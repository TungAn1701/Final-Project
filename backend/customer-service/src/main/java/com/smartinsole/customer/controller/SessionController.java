package com.smartinsole.customer.controller;

import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.common.dto.CadInsoleSpecDto;
import com.smartinsole.common.dto.GaitSessionDto;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.CustomerCacheService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping
public class SessionController {

    private final GaitSessionRepository sessionRepository;
    private final CustomerRepository customerRepository;
    private final CustomerCacheService cacheService;

    @Autowired
    public SessionController(
            GaitSessionRepository sessionRepository,
            CustomerRepository customerRepository,
            @Autowired(required = false) CustomerCacheService cacheService
    ) {
        this.sessionRepository = sessionRepository;
        this.customerRepository = customerRepository;
        this.cacheService = cacheService;
    }

    public SessionController(GaitSessionRepository sessionRepository, CustomerRepository customerRepository) {
        this(sessionRepository, customerRepository, null);
    }

    private GaitSessionDto toDto(GaitSessionEntity e) {
        CadInsoleSpecDto cadSpec = null;
        if (e.getCadArchHeightMm() != null || e.getCadShoreArchA() != null) {
            cadSpec = CadInsoleSpecDto.builder()
                    .archHeightMm(e.getCadArchHeightMm())
                    .heelWedgeDeg(e.getCadHeelWedgeDeg())
                    .heelCupDepthMm(e.getCadHeelCupDepthMm())
                    .metaDomeMm(e.getCadMetaDomeMm())
                    .shoreArchA(e.getCadShoreArchA())
                    .shoreHeelA(e.getCadShoreHeelA())
                    .shoreForeA(e.getCadShoreForeA())
                    .build();
        }
        return GaitSessionDto.builder()
                .id(e.getId())
                .customerId(e.getCustomer().getId())
                .deviceMac(e.getDeviceMac())
                .activityType(e.getActivityType())
                .stepCount(e.getStepCount())
                .status(e.getStatus())
                .notes(e.getNotes())
                .startTime(e.getStartTime())
                .endTime(e.getEndTime())
                .createdAt(e.getCreatedAt())
                .sensorLayout(e.getSensorLayout() != null ? e.getSensorLayout() : SensorConstants.SENSOR_LAYOUT_NAME)
                .analysisStatus(e.getAnalysisStatus())
                .validStepCount(e.getValidStepCount())
                .archClass(e.getArchClass())
                .archLabel(e.getArchLabel())
                .archIndexPredicted(e.getArchIndexPredicted())
                .probHighArch(e.getProbHighArch())
                .probNormalArch(e.getProbNormalArch())
                .probFlatFoot(e.getProbFlatFoot())
                .flatFootBinaryProb(e.getFlatFootBinaryProb())
                .flatFootScreening(e.getFlatFootScreening())
                .cadInsoleSpec(cadSpec)
                .build();
    }

    private boolean hasRole(String role) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        String target = "ROLE_" + role.toUpperCase();
        return auth.getAuthorities().stream().anyMatch(a -> target.equals(a.getAuthority()));
    }

    private boolean isCustomerAccessDenied(String targetCustomerId) {
        if (!hasRole("CUSTOMER")) {
            return false;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Object details = auth != null ? auth.getDetails() : null;
        String ownCustomerId = details instanceof String ? (String) details : null;
        return ownCustomerId == null || !ownCustomerId.equals(targetCustomerId);
    }

    // 1. Create a new Measurement Session
    @PostMapping("/api/v1/sessions")
    public ResponseEntity<GaitSessionDto> createSession(@RequestBody GaitSessionDto dto) {
        if (isCustomerAccessDenied(dto.getCustomerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (dto.getId() != null && !dto.getId().isBlank() && sessionRepository.existsById(dto.getId())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
        Optional<CustomerEntity> customerOpt = customerRepository.findById(dto.getCustomerId());
        if (customerOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }

        GaitSessionEntity entity = GaitSessionEntity.builder()
                .id(dto.getId() != null && !dto.getId().isBlank() ? dto.getId() : UUID.randomUUID().toString())
                .customer(customerOpt.get())
                .deviceMac(dto.getDeviceMac())
                .activityType(dto.getActivityType() != null ? dto.getActivityType() : "walking")
                .stepCount(0)
                .status(dto.getStatus() != null ? dto.getStatus() : "RECORDING")
                .sensorLayout(dto.getSensorLayout() != null ? dto.getSensorLayout() : SensorConstants.SENSOR_LAYOUT_NAME)
                .analysisStatus("PENDING")
                .notes(dto.getNotes())
                .startTime(dto.getStartTime() != null ? dto.getStartTime() : LocalDateTime.now())
                .build();

        GaitSessionEntity saved = sessionRepository.save(entity);
        GaitSessionDto savedDto = toDto(saved);
        if (cacheService != null) {
            cacheService.cacheSession(savedDto);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(savedDto);
    }

    // 2. Get Session by ID
    @GetMapping("/api/v1/sessions/{id}")
    public ResponseEntity<GaitSessionDto> getSession(@PathVariable String id) {
        if (cacheService != null) {
            Optional<GaitSessionDto> cached = cacheService.getCachedSession(id);
            if (cached.isPresent()) {
                if (isCustomerAccessDenied(cached.get().getCustomerId())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
                }
                return ResponseEntity.ok(cached.get());
            }
        }
        Optional<GaitSessionEntity> sessionOpt = sessionRepository.findById(id);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        GaitSessionDto dto = toDto(sessionOpt.get());
        if (isCustomerAccessDenied(dto.getCustomerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (cacheService != null) {
            cacheService.cacheSession(dto);
        }
        return ResponseEntity.ok(dto);
    }

    // 3. Mark Session Completed
    @PutMapping("/api/v1/sessions/{id}/complete")
    public ResponseEntity<GaitSessionDto> completeSession(@PathVariable String id) {
        Optional<GaitSessionEntity> sessionOpt = sessionRepository.findById(id);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        GaitSessionEntity session = sessionOpt.get();
        if (session.getCustomer() != null && isCustomerAccessDenied(session.getCustomer().getId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        session.setStatus("COMPLETED");
        session.setEndTime(LocalDateTime.now());
        GaitSessionEntity saved = sessionRepository.save(session);
        GaitSessionDto dto = toDto(saved);
        if (cacheService != null) {
            cacheService.cacheSession(dto);
        }
        return ResponseEntity.ok(dto);
    }

    // 4. List all sessions of a Customer
    @GetMapping({"/api/v1/customers/{customerId}/sessions", "/api/v1/patients/{customerId}/sessions"})
    public ResponseEntity<List<GaitSessionDto>> listCustomerSessions(@PathVariable String customerId) {
        if (isCustomerAccessDenied(customerId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        List<GaitSessionEntity> list = sessionRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
        return ResponseEntity.ok(list.stream().map(this::toDto).collect(Collectors.toList()));
    }

    // 5. List all active / recent sessions across all patients
    @GetMapping("/api/v1/sessions")
    public ResponseEntity<List<GaitSessionDto>> listAllSessions() {
        if (hasRole("CUSTOMER")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        List<GaitSessionEntity> list = sessionRepository.findAllByOrderByCreatedAtDesc();
        return ResponseEntity.ok(list.stream().map(this::toDto).collect(Collectors.toList()));
    }
}
