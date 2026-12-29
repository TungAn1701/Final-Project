package com.smartinsole.customer.controller;

import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.common.dto.CadInsoleSpecDto;
import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.dto.FootstepRecordDto;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.AiInferenceClientService;
import com.smartinsole.customer.service.CustomerCacheService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping
public class FootstepController {

    private final FootstepMeasurementRepository footstepRepository;
    private final GaitSessionRepository sessionRepository;
    private final CustomerCacheService cacheService;
    private final AiInferenceClientService aiInferenceClient;

    @Autowired
    public FootstepController(
            FootstepMeasurementRepository footstepRepository,
            GaitSessionRepository sessionRepository,
            @Autowired(required = false) CustomerCacheService cacheService,
            @Autowired(required = false) AiInferenceClientService aiInferenceClient
    ) {
        this.footstepRepository = footstepRepository;
        this.sessionRepository = sessionRepository;
        this.cacheService = cacheService;
        this.aiInferenceClient = aiInferenceClient;
    }

    public FootstepController(
            FootstepMeasurementRepository footstepRepository,
            GaitSessionRepository sessionRepository,
            CustomerCacheService cacheService
    ) {
        this(footstepRepository, sessionRepository, cacheService, null);
    }

    public FootstepController(FootstepMeasurementRepository footstepRepository, GaitSessionRepository sessionRepository) {
        this(footstepRepository, sessionRepository, null, null);
    }

    private CadInsoleSpecDto toCadDto(
            Double archH, Double wedge, Double cup, Double meta, Double sArch, Double sHeel, Double sFore
    ) {
        if (archH == null && wedge == null && cup == null && meta == null && sArch == null && sHeel == null && sFore == null) {
            return null;
        }
        return CadInsoleSpecDto.builder()
                .archHeightMm(archH)
                .heelWedgeDeg(wedge)
                .heelCupDepthMm(cup)
                .metaDomeMm(meta)
                .shoreArchA(sArch)
                .shoreHeelA(sHeel)
                .shoreForeA(sFore)
                .build();
    }

    private FootstepRecordDto toDto(FootstepMeasurementEntity e) {
        return FootstepRecordDto.builder()
                .id(e.getId())
                .sessionId(e.getSession().getId())
                .stepNumber(e.getStepNumber())
                .footSide(e.getFootSide())
                .durationMs(e.getDurationMs())
                .sampleCount(e.getSampleCount())
                .peakPressureP0(e.getPeakPressureP0())
                .peakPressureP1(e.getPeakPressureP1())
                .peakPressureP2(e.getPeakPressureP2())
                .peakPressureP3(e.getPeakPressureP3())
                .peakPressureP4(e.getPeakPressureP4())
                .peakPressureP5(e.getPeakPressureP5())
                .avgTotalPressure(e.getAvgTotalPressure())
                .recordedAt(e.getRecordedAt())
                .analysisStatus(e.getAnalysisStatus())
                .validStep(e.getValidStep())
                .validConfidence(e.getValidConfidence())
                .archClass(e.getArchClass())
                .archLabel(e.getArchLabel())
                .probHighArch(e.getProbHighArch())
                .probNormalArch(e.getProbNormalArch())
                .probFlatFoot(e.getProbFlatFoot())
                .flatFootBinaryProb(e.getFlatFootBinaryProb())
                .flatFootScreening(e.getFlatFootScreening())
                .archIndexPredicted(e.getArchIndexPredicted())
                .clinicalValgusProb(e.getClinicalValgusProb())
                .tcaAngleDegEst(e.getTcaAngleDegEst())
                .cadInsoleSpec(toCadDto(
                        e.getCadArchHeightMm(),
                        e.getCadHeelWedgeDeg(),
                        e.getCadHeelCupDepthMm(),
                        e.getCadMetaDomeMm(),
                        e.getCadShoreArchA(),
                        e.getCadShoreHeelA(),
                        e.getCadShoreForeA()
                ))
                .build();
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

        List<FootstepMeasurementEntity> pool = !validRight.isEmpty() ? validRight : analyzedRight;
        if (pool.isEmpty()) {
            boolean hasOnlyLeft = !steps.isEmpty() && steps.stream().allMatch(s -> "left".equalsIgnoreCase(s.getFootSide()));
            session.setAnalysisStatus(hasOnlyLeft ? "SKIPPED_LEFT" : "PENDING");
            sessionRepository.save(session);
            return;
        }

        double avgHigh = pool.stream().mapToDouble(s -> s.getProbHighArch() != null ? s.getProbHighArch() : 0.0).average().orElse(0.0);
        double avgNormal = pool.stream().mapToDouble(s -> s.getProbNormalArch() != null ? s.getProbNormalArch() : 0.0).average().orElse(0.0);
        double avgFlat = pool.stream().mapToDouble(s -> s.getProbFlatFoot() != null ? s.getProbFlatFoot() : 0.0).average().orElse(0.0);
        int aggClass = (avgHigh >= avgNormal && avgHigh >= avgFlat) ? 0 : (avgFlat >= avgNormal ? 2 : 1);

        double avgAi = pool.stream().mapToDouble(FootstepMeasurementEntity::getArchIndexPredicted).average().orElse(0.24);
        double avgFlatBin = pool.stream()
                .mapToDouble(s -> s.getFlatFootBinaryProb() != null ? s.getFlatFootBinaryProb() : avgFlat)
                .average()
                .orElse(avgFlat);

        session.setAnalysisStatus(!validRight.isEmpty() ? "ANALYZED" : "NO_VALID_STEPS");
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

        sessionRepository.save(session);
    }

    // 1. Ingest segmented footstep from Ingestion Service & run Strategy 1-3-1-1 ML inference on right foot
    @Transactional
    @PostMapping("/api/v1/sessions/{sessionId}/footsteps")
    public ResponseEntity<FootstepRecordDto> recordFootstep(
            @PathVariable String sessionId,
            @RequestBody FootstepRawDataDto rawStep
    ) {
        Optional<GaitSessionEntity> sessionOpt = sessionRepository.findById(sessionId);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        GaitSessionEntity session = sessionOpt.get();
        if (isCustomerOwnerDenied(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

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
                .id(UUID.randomUUID().toString())
                .session(session)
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
            Optional<AiInferenceClientService.AiStepPrediction> predOpt =
                    aiInferenceClient.predictStep(rawStep, session.getCustomer());
            if (predOpt.isPresent()) {
                AiInferenceClientService.AiStepPrediction pred = predOpt.get();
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

        FootstepMeasurementEntity saved = footstepRepository.save(builder.build());

        // Atomic step count increment
        sessionRepository.incrementStepCount(sessionId);

        // Refresh Subject-level ML aggregation on GaitSessionEntity when AI client is active
        if (aiInferenceClient != null) {
            updateSessionAggregatedAnalysis(session);
        }

        if (cacheService != null) {
            cacheService.evictSession(sessionId);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(saved));
    }

    // 2. Get full session ML analysis summary + footsteps (for Frontend real-time display)
    @GetMapping("/api/v1/sessions/{sessionId}/analysis")
    public ResponseEntity<Map<String, Object>> getSessionAnalysis(@PathVariable String sessionId) {
        if (isCustomerSessionAccessDenied(sessionId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        Optional<GaitSessionEntity> sessionOpt = sessionRepository.findById(sessionId);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        GaitSessionEntity s = sessionOpt.get();
        List<FootstepRecordDto> steps = footstepRepository.findBySessionIdOrderByStepNumberAsc(sessionId)
                .stream().map(this::toDto).collect(Collectors.toList());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("sessionId", s.getId());
        resp.put("customerId", s.getCustomer() != null ? s.getCustomer().getId() : null);
        resp.put("sensorLayout", s.getSensorLayout() != null ? s.getSensorLayout() : SensorConstants.SENSOR_LAYOUT_NAME);
        resp.put("analysisStatus", s.getAnalysisStatus() != null ? s.getAnalysisStatus() : "PENDING");
        resp.put("stepCount", s.getStepCount());
        resp.put("validStepCount", s.getValidStepCount() != null ? s.getValidStepCount() : 0);
        resp.put("archClass", s.getArchClass());
        resp.put("archLabel", s.getArchLabel());
        resp.put("archIndexPredicted", s.getArchIndexPredicted());
        resp.put("probHighArch", s.getProbHighArch());
        resp.put("probNormalArch", s.getProbNormalArch());
        resp.put("probFlatFoot", s.getProbFlatFoot());
        resp.put("flatFootBinaryProb", s.getFlatFootBinaryProb());
        resp.put("flatFootScreening", s.getFlatFootScreening());
        resp.put("cadInsoleSpec", toCadDto(
                s.getCadArchHeightMm(),
                s.getCadHeelWedgeDeg(),
                s.getCadHeelCupDepthMm(),
                s.getCadMetaDomeMm(),
                s.getCadShoreArchA(),
                s.getCadShoreHeelA(),
                s.getCadShoreForeA()
        ));
        resp.put("footsteps", steps);
        return ResponseEntity.ok(resp);
    }

    private boolean isCustomerOwnerDenied(GaitSessionEntity session) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        boolean isCustomer = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()));
        if (!isCustomer) {
            return false;
        }
        Object details = auth.getDetails();
        String ownCustomerId = details instanceof String ? (String) details : null;
        if (ownCustomerId == null) {
            return true;
        }
        return session == null || session.getCustomer() == null || !ownCustomerId.equals(session.getCustomer().getId());
    }

    private boolean isCustomerSessionAccessDenied(String sessionId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        boolean isCustomer = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()));
        if (!isCustomer) {
            return false;
        }
        Object details = auth.getDetails();
        String ownCustomerId = details instanceof String ? (String) details : null;
        if (ownCustomerId == null) {
            return true;
        }
        return sessionRepository.findById(sessionId)
                .map(s -> s.getCustomer() == null || !ownCustomerId.equals(s.getCustomer().getId()))
                .orElse(false);
    }

    // 3. List footsteps of a session
    @GetMapping("/api/v1/sessions/{sessionId}/footsteps")
    public ResponseEntity<List<FootstepRecordDto>> listSessionFootsteps(@PathVariable String sessionId) {
        if (isCustomerSessionAccessDenied(sessionId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        List<FootstepMeasurementEntity> list = footstepRepository.findBySessionIdOrderByStepNumberAsc(sessionId);
        return ResponseEntity.ok(list.stream().map(this::toDto).collect(Collectors.toList()));
    }

    // 4. Health check
    @GetMapping("/health")
    public ResponseEntity<Object> healthCheck() {
        return ResponseEntity.ok().body("{\"status\":\"UP\",\"service\":\"customer-service\",\"port\":8082}");
    }
}
