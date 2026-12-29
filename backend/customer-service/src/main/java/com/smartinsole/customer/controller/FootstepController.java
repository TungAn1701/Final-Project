package com.smartinsole.customer.controller;

import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.common.dto.CadInsoleSpecDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.dto.FootstepRecordDto;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.FootstepSamplesRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.FootstepRecordingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping
public class FootstepController {

    private final FootstepMeasurementRepository footstepRepository;
    private final GaitSessionRepository sessionRepository;
    private final FootstepRecordingService recordingService;
    private final FootstepSamplesRepository samplesRepository;

    public FootstepController(
            FootstepMeasurementRepository footstepRepository,
            GaitSessionRepository sessionRepository,
            FootstepRecordingService recordingService,
            FootstepSamplesRepository samplesRepository
    ) {
        this.footstepRepository = footstepRepository;
        this.sessionRepository = sessionRepository;
        this.recordingService = recordingService;
        this.samplesRepository = samplesRepository;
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

    // 1. Ingest segmented footstep from Ingestion Service & run Strategy 1-3-1-1 ML inference on right foot
    @PostMapping("/api/v1/sessions/{sessionId}/footsteps")
    public ResponseEntity<FootstepRecordDto> recordFootstep(
            @PathVariable String sessionId,
            @RequestBody FootstepRawDataDto rawStep
    ) {
        Optional<GaitSessionEntity> sessionOpt = sessionRepository.findWithCustomerById(sessionId);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        GaitSessionEntity session = sessionOpt.get();
        if (isCustomerOwnerDenied(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        FootstepMeasurementEntity saved = recordingService.record(sessionId, rawStep, session.getCustomer());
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
        resp.put("dataSource", s.getDataSource());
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

    // 4. Raw 6-channel signal of one footstep; 404 for steps stored before raw signals were kept
    @GetMapping("/api/v1/sessions/{sessionId}/footsteps/{footstepId}/samples")
    public ResponseEntity<Map<String, Object>> getFootstepSamples(
            @PathVariable String sessionId,
            @PathVariable String footstepId
    ) {
        if (isCustomerSessionAccessDenied(sessionId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return samplesRepository.findByFootstepIdAndFootstep_Session_Id(footstepId, sessionId)
                .map(s -> {
                    Map<String, Object> resp = new LinkedHashMap<>();
                    resp.put("footstepId", s.getFootstepId());
                    resp.put("samplingRateHz", s.getSamplingRateHz());
                    resp.put("startTimestampMs", s.getStartTimestampMs());
                    resp.put("samples", s.getSamples());
                    return ResponseEntity.ok(resp);
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // 5. Health check
    @GetMapping("/health")
    public ResponseEntity<Object> healthCheck() {
        return ResponseEntity.ok().body("{\"status\":\"UP\",\"service\":\"customer-service\",\"port\":8082}");
    }
}
