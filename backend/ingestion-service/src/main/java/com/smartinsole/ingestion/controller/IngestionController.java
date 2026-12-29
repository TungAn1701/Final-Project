package com.smartinsole.ingestion.controller;

import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.ingestion.security.SessionAccessGuard;
import com.smartinsole.ingestion.service.BufferManagerService;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping
public class IngestionController {

    private final BufferManagerService bufferManagerService;
    private final SessionAccessGuard accessGuard;

    public IngestionController(BufferManagerService bufferManagerService, SessionAccessGuard accessGuard) {
        this.bufferManagerService = bufferManagerService;
        this.accessGuard = accessGuard;
    }

    private void requireSessionAccess(String sessionId) {
        HttpStatus access = accessGuard.check(sessionId, SecurityContextHolder.getContext().getAuthentication());
        if (access != HttpStatus.OK) {
            throw new ResponseStatusException(access, switch (access) {
                case BAD_REQUEST -> "Mã phiên đo không hợp lệ.";
                case NOT_FOUND -> "Không tìm thấy phiên đo.";
                case SERVICE_UNAVAILABLE -> "Chưa kiểm tra được chủ phiên đo. Vui lòng thử lại.";
                default -> "Không có quyền ghi dữ liệu vào phiên đo này.";
            });
        }
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SampleIngestRequest {
        private String sessionId;
        private String footSide = "right";
        private FSRSampleDto sample;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BatchIngestRequest {
        private String sessionId;
        private String footSide = "right";
        private List<FSRSampleDto> samples;
    }

    @PostMapping("/api/v1/ingest/sample")
    public ResponseEntity<Map<String, Object>> ingestSample(@RequestBody SampleIngestRequest req) {
        requireSessionAccess(req.getSessionId());
        if (req.getSample() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu mẫu dữ liệu cảm biến.");
        }
        Optional<FootstepRawDataDto> stepOpt = bufferManagerService.processSample(
                req.getSessionId(), req.getFootSide(), req.getSample()
        );

        Map<String, Object> resp = new HashMap<>();
        if (stepOpt.isPresent()) {
            FootstepRawDataDto step = stepOpt.get();
            resp.put("status", "step_completed");
            resp.put("stepId", step.getStepId());
            resp.put("durationMs", step.getDurationMs());
            resp.put("sampleCount", step.getSamples().size());
        } else {
            resp.put("status", "buffering");
        }
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/api/v1/ingest/batch")
    public ResponseEntity<Map<String, Object>> ingestBatch(@RequestBody BatchIngestRequest req) {
        requireSessionAccess(req.getSessionId());
        if (req.getSamples() != null && req.getSamples().stream().anyMatch(Objects::isNull)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Danh sách mẫu có phần tử rỗng.");
        }
        List<FootstepRawDataDto> completed = new ArrayList<>();
        if (req.getSamples() != null) {
            for (FSRSampleDto s : req.getSamples()) {
                Optional<FootstepRawDataDto> stepOpt = bufferManagerService.processSample(
                        req.getSessionId(), req.getFootSide(), s
                );
                stepOpt.ifPresent(completed::add);
            }
        }

        Map<String, Object> resp = new HashMap<>();
        resp.put("status", "processed");
        resp.put("processedSamples", req.getSamples() != null ? req.getSamples().size() : 0);
        resp.put("detectedSteps", completed.size());
        List<Integer> stepIds = new ArrayList<>();
        for (FootstepRawDataDto st : completed) {
            stepIds.add(st.getStepId());
        }
        resp.put("stepIds", stepIds);

        return ResponseEntity.ok(resp);
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> healthCheck() {
        Map<String, Object> map = new HashMap<>();
        map.put("status", "UP");
        map.put("service", "ingestion-service");
        map.put("port", 8081);
        return ResponseEntity.ok(map);
    }
}
