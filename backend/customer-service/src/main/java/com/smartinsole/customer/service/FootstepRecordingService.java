package com.smartinsole.customer.service;

import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.queue.SessionStepQueue;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.FootstepSamplesEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.AiInferenceClientService.AiStepPrediction;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/**
 * Stores analysed footsteps with their raw samples and refreshes the session totals, in one short transaction that
 * locks the session row. AI inference always runs before it, so no transaction waits for ai-service.
 */
@Service
public class FootstepRecordingService {

    private final FootstepMeasurementRepository footstepRepository;
    private final GaitSessionRepository sessionRepository;
    private final CustomerCacheService cacheService;
    private final AiInferenceClientService aiInferenceClient;
    private final TransactionTemplate transactionTemplate;

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired
    public FootstepRecordingService(
            FootstepMeasurementRepository footstepRepository,
            GaitSessionRepository sessionRepository,
            @Autowired(required = false) CustomerCacheService cacheService,
            @Autowired(required = false) AiInferenceClientService aiInferenceClient,
            @Autowired(required = false) PlatformTransactionManager transactionManager
    ) {
        this.footstepRepository = footstepRepository;
        this.sessionRepository = sessionRepository;
        this.cacheService = cacheService;
        this.aiInferenceClient = aiInferenceClient;
        this.transactionTemplate = transactionManager != null ? new TransactionTemplate(transactionManager) : null;
    }

    /** Stores one step at once. Only used when ingestion-service cannot hold steps in Redis. */
    public FootstepMeasurementEntity record(String sessionId, FootstepRawDataDto rawStep, CustomerEntity customer) {
        Optional<AiStepPrediction> prediction = isLeft(rawStep) || aiInferenceClient == null || !hasSamples(rawStep)
                ? Optional.empty()
                : aiInferenceClient.predictStep(rawStep, customer);
        FootstepMeasurementEntity saved = inTransaction(
                () -> store(sessionId, List.of(rawStep), List.of(prediction), false).get(0));
        evictCachedSession(sessionId);
        return saved;
    }

    /**
     * Stores the held steps of an ended session, their raw samples and the session diagnosis in one transaction.
     * Safe to repeat: steps that are already stored are left as they are.
     */
    public void recordSession(
            String sessionId,
            List<FootstepRawDataDto> steps,
            List<Optional<AiStepPrediction>> predictions
    ) {
        inTransaction(() -> store(sessionId, steps, predictions, true));
        evictCachedSession(sessionId);
    }

    // Evict only after commit, otherwise a concurrent read could cache the old row again
    private void evictCachedSession(String sessionId) {
        if (cacheService != null) {
            cacheService.evictSession(sessionId);
        }
    }

    private <T> T inTransaction(Supplier<T> work) {
        return transactionTemplate != null ? transactionTemplate.execute(status -> work.get()) : work.get();
    }

    private List<FootstepMeasurementEntity> store(
            String sessionId,
            List<FootstepRawDataDto> steps,
            List<Optional<AiStepPrediction>> predictions,
            boolean endSession
    ) {
        GaitSessionEntity session = sessionRepository.findByIdForUpdate(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiên đo."));

        // A retried delivery of the same step must not be counted twice
        List<String> uids = steps.stream().map(FootstepRawDataDto::getStepUid).filter(FootstepRecordingService::isUid).toList();
        Map<String, FootstepMeasurementEntity> known = new HashMap<>();
        if (!uids.isEmpty()) {
            footstepRepository.findAllById(uids).forEach(e -> known.put(e.getId(), e));
        }

        List<FootstepMeasurementEntity> result = new ArrayList<>();
        int added = 0;
        for (int i = 0; i < steps.size(); i++) {
            FootstepRawDataDto rawStep = steps.get(i);
            String uid = isUid(rawStep.getStepUid()) ? rawStep.getStepUid() : UUID.randomUUID().toString();
            FootstepMeasurementEntity entity = known.get(uid);
            if (entity == null) {
                entity = insert(measure(rawStep, predictions.get(i)).id(uid).session(session).build(), rawStep);
                known.put(uid, entity);
                added++;
            } else if (!sessionId.equals(entity.getSession().getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã bước chân đã được dùng ở phiên đo khác.");
            }
            result.add(entity);
        }

        session.setStepCount(session.getStepCount() + added);
        if (aiInferenceClient != null && (added > 0 || endSession)) {
            updateSessionAggregatedAnalysis(session);
        }
        if (endSession && "RECORDING".equals(session.getStatus())) {
            // Nobody ended the session: it is closed because nothing arrived for the idle timeout
            session.setStatus("COMPLETED");
            session.setEndTime(LocalDateTime.now().minus(SessionStepQueue.IDLE_TIMEOUT));
        }
        sessionRepository.save(session);
        return result;
    }

    private static boolean isUid(String uid) {
        return uid != null && !uid.isBlank();
    }

    private static boolean isLeft(FootstepRawDataDto step) {
        return step.getFootSide() != null && "left".equalsIgnoreCase(step.getFootSide().trim());
    }

    private static boolean hasSamples(FootstepRawDataDto step) {
        return step.getSamples() != null && !step.getSamples().isEmpty();
    }

    /** persist() instead of save(): ids are assigned here, so save() would first look every row up. */
    private FootstepMeasurementEntity insert(FootstepMeasurementEntity entity, FootstepRawDataDto rawStep) {
        if (entityManager == null) {
            return footstepRepository.save(entity);
        }
        entityManager.persist(entity);
        if (hasSamples(rawStep)) {
            entityManager.persist(toSamples(entity, rawStep));
        }
        return entity;
    }

    static FootstepSamplesEntity toSamples(FootstepMeasurementEntity entity, FootstepRawDataDto rawStep) {
        List<FSRSampleDto> raw = rawStep.getSamples();
        double start = raw.get(0).getTimestampMs();
        Map<String, List<Double>> channels = new LinkedHashMap<>();
        channels.put("t", raw.stream().map(s -> s.getTimestampMs() - start).toList());
        channels.put("p0", raw.stream().map(FSRSampleDto::getP0).toList());
        channels.put("p1", raw.stream().map(FSRSampleDto::getP1).toList());
        channels.put("p2", raw.stream().map(FSRSampleDto::getP2).toList());
        channels.put("p3", raw.stream().map(FSRSampleDto::getP3).toList());
        channels.put("p4", raw.stream().map(FSRSampleDto::getP4).toList());
        channels.put("p5", raw.stream().map(FSRSampleDto::getP5).toList());
        return FootstepSamplesEntity.builder()
                .footstep(entity)
                .samplingRateHz(rawStep.getSamplingRateHz())
                .startTimestampMs(start)
                .samples(channels)
                .build();
    }

    private FootstepMeasurementEntity.FootstepMeasurementEntityBuilder measure(
            FootstepRawDataDto rawStep,
            Optional<AiStepPrediction> predOpt
    ) {
        // Calculate peak pressures and averages
        double[] peaks = new double[6];
        double sumTotalPressure = 0.0;
        List<FSRSampleDto> samples = rawStep.getSamples();
        int n = samples != null ? samples.size() : 0;

        if (samples != null) {
            for (FSRSampleDto s : samples) {
                peaks[0] = Math.max(peaks[0], s.getP0());
                peaks[1] = Math.max(peaks[1], s.getP1());
                peaks[2] = Math.max(peaks[2], s.getP2());
                peaks[3] = Math.max(peaks[3], s.getP3());
                peaks[4] = Math.max(peaks[4], s.getP4());
                peaks[5] = Math.max(peaks[5], s.getP5());
                sumTotalPressure += s.getTotalPressure();
            }
        }
        double avgTotalPressure = n > 0 ? (sumTotalPressure / n) : 0.0;
        String side = rawStep.getFootSide() != null ? rawStep.getFootSide().trim().toLowerCase() : "right";

        FootstepMeasurementEntity.FootstepMeasurementEntityBuilder builder = FootstepMeasurementEntity.builder()
                .stepNumber(rawStep.getStepId())
                .footSide(side)
                .durationMs(rawStep.getDurationMs())
                .sampleCount(n)
                .peakPressureP0(Math.round(peaks[0] * 10.0) / 10.0)
                .peakPressureP1(Math.round(peaks[1] * 10.0) / 10.0)
                .peakPressureP2(Math.round(peaks[2] * 10.0) / 10.0)
                .peakPressureP3(Math.round(peaks[3] * 10.0) / 10.0)
                .peakPressureP4(Math.round(peaks[4] * 10.0) / 10.0)
                .peakPressureP5(Math.round(peaks[5] * 10.0) / 10.0)
                .avgTotalPressure(Math.round(avgTotalPressure * 10.0) / 10.0);

        // Apply Strategy 1-3-1-1 ML inference exclusively to Right-foot steps
        if ("left".equals(side)) {
            builder.analysisStatus("SKIPPED_LEFT");
        } else if (aiInferenceClient != null && samples != null && !samples.isEmpty()) {
            if (predOpt.isPresent()) {
                AiStepPrediction pred = predOpt.get();
                boolean isValid = Boolean.TRUE.equals(pred.getValidStep());
                builder.analysisStatus(isValid ? "ANALYZED" : "INVALID_STEP")
                        .validStep(pred.getValidStep())
                        .validConfidence(pred.getValidConfidence())
                        .archClass(pred.getArchClass())
                        .archLabel(pred.getArchLabelVi() != null ? pred.getArchLabelVi() : pred.getArchLabel())
                        .flatFootBinaryProb(pred.getFlatFootBinaryProb())
                        .flatFootScreening(pred.getFlatFootScreening())
                        .archIndexPredicted(pred.getArchIndexPredicted())
                        .clinicalValgusProb(pred.getClinicalValgusProb())
                        .tcaAngleDegEst(pred.getTcaAngleDegEst());

                if (pred.getArchProbabilities() != null) {
                    builder.probHighArch(pred.getArchProbabilities().getHighArch())
                            .probNormalArch(pred.getArchProbabilities().getNormalArch())
                            .probFlatFoot(pred.getArchProbabilities().getFlatFoot());
                }
                if (pred.getCadInsoleMmShore() != null) {
                    AiInferenceClientService.CadSpec cad = pred.getCadInsoleMmShore();
                    builder.cadArchHeightMm(cad.getArchHeightMm())
                            .cadHeelWedgeDeg(cad.getHeelWedgeDeg())
                            .cadHeelCupDepthMm(cad.getHeelCupDepthMm())
                            .cadMetaDomeMm(cad.getMetaDomeMm())
                            .cadShoreArchA(cad.getShoreArchA())
                            .cadShoreHeelA(cad.getShoreHeelA())
                            .cadShoreForeA(cad.getShoreForeA());
                }
            } else {
                builder.analysisStatus("FAILED");
            }
        } else {
            builder.analysisStatus("PENDING");
        }
        return builder;
    }

    private static double roundTo(double val, int decimals) {
        double scale = Math.pow(10, decimals);
        return Math.round(val * scale) / scale;
    }

    private static String archLabelViForClass(int archClass) {
        return switch (archClass) {
            case 0 -> "Bàn chân vòm cao (Pes Cavus)";
            case 2 -> "Bàn chân bẹt (Pes Planus)";
            default -> "Vòm bàn chân bình thường (Normal Arch)";
        };
    }

    private void updateSessionAggregatedAnalysis(GaitSessionEntity session) {
        List<FootstepMeasurementEntity> steps = footstepRepository.findBySessionIdOrderByStepNumberAsc(session.getId());
        List<FootstepMeasurementEntity> analyzedRight = steps.stream()
                .filter(s -> !"left".equalsIgnoreCase(s.getFootSide()))
                .filter(s -> "ANALYZED".equals(s.getAnalysisStatus()) || "INVALID_STEP".equals(s.getAnalysisStatus()))
                .filter(s -> s.getArchIndexPredicted() != null)
                .collect(Collectors.toList());

        List<FootstepMeasurementEntity> validRight = analyzedRight.stream()
                .filter(s -> Boolean.TRUE.equals(s.getValidStep()))
                .collect(Collectors.toList());

        session.setSensorLayout(SensorConstants.SENSOR_LAYOUT_NAME);
        session.setValidStepCount(validRight.size());

        if (validRight.isEmpty()) {
            // Never derive a diagnosis or CAD specification from steps the model rejected
            boolean hasOnlyLeft = !steps.isEmpty() && steps.stream().allMatch(s -> "left".equalsIgnoreCase(s.getFootSide()));
            boolean aiFailed = steps.stream().anyMatch(s -> "FAILED".equals(s.getAnalysisStatus()));
            session.setAnalysisStatus(hasOnlyLeft ? "SKIPPED_LEFT"
                    : !analyzedRight.isEmpty() ? "NO_VALID_STEPS"
                    : aiFailed ? "FAILED" : "PENDING");
            return;
        }
        List<FootstepMeasurementEntity> pool = validRight;

        double avgHigh = pool.stream().mapToDouble(s -> s.getProbHighArch() != null ? s.getProbHighArch() : 0.0).average().orElse(0.0);
        double avgNormal = pool.stream().mapToDouble(s -> s.getProbNormalArch() != null ? s.getProbNormalArch() : 0.0).average().orElse(0.0);
        double avgFlat = pool.stream().mapToDouble(s -> s.getProbFlatFoot() != null ? s.getProbFlatFoot() : 0.0).average().orElse(0.0);
        int aggClass = (avgHigh >= avgNormal && avgHigh >= avgFlat) ? 0 : (avgFlat >= avgNormal ? 2 : 1);

        double avgAi = pool.stream().mapToDouble(FootstepMeasurementEntity::getArchIndexPredicted).average().orElse(0.24);
        double avgFlatBin = pool.stream()
                .mapToDouble(s -> s.getFlatFootBinaryProb() != null ? s.getFlatFootBinaryProb() : avgFlat)
                .average()
                .orElse(avgFlat);

        session.setAnalysisStatus("ANALYZED");
        session.setArchClass(aggClass);
        session.setArchLabel(archLabelViForClass(aggClass));
        session.setArchIndexPredicted(roundTo(avgAi, 4));
        session.setProbHighArch(roundTo(avgHigh, 4));
        session.setProbNormalArch(roundTo(avgNormal, 4));
        session.setProbFlatFoot(roundTo(avgFlat, 4));
        session.setFlatFootBinaryProb(roundTo(avgFlatBin, 4));
        session.setFlatFootScreening(avgFlatBin >= SensorConstants.FLAT_FOOT_BINARY_THRESHOLD);

        session.setCadArchHeightMm(roundTo(pool.stream().filter(s -> s.getCadArchHeightMm() != null).mapToDouble(FootstepMeasurementEntity::getCadArchHeightMm).average().orElse(13.0), 2));
        session.setCadHeelWedgeDeg(roundTo(pool.stream().filter(s -> s.getCadHeelWedgeDeg() != null).mapToDouble(FootstepMeasurementEntity::getCadHeelWedgeDeg).average().orElse(3.3), 2));
        session.setCadHeelCupDepthMm(roundTo(pool.stream().filter(s -> s.getCadHeelCupDepthMm() != null).mapToDouble(FootstepMeasurementEntity::getCadHeelCupDepthMm).average().orElse(13.1), 2));
        session.setCadMetaDomeMm(roundTo(pool.stream().filter(s -> s.getCadMetaDomeMm() != null).mapToDouble(FootstepMeasurementEntity::getCadMetaDomeMm).average().orElse(0.05), 2));
        session.setCadShoreArchA(roundTo(pool.stream().filter(s -> s.getCadShoreArchA() != null).mapToDouble(FootstepMeasurementEntity::getCadShoreArchA).average().orElse(59.0), 1));
        session.setCadShoreHeelA(roundTo(pool.stream().filter(s -> s.getCadShoreHeelA() != null).mapToDouble(FootstepMeasurementEntity::getCadShoreHeelA).average().orElse(48.5), 1));
        session.setCadShoreForeA(roundTo(pool.stream().filter(s -> s.getCadShoreForeA() != null).mapToDouble(FootstepMeasurementEntity::getCadShoreForeA).average().orElse(41.0), 1));
    }
}
