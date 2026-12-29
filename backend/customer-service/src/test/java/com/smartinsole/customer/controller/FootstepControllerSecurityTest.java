package com.smartinsole.customer.controller;

import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.FootstepRecordingService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FootstepControllerSecurityTest {

    @Mock
    private FootstepMeasurementRepository footstepRepository;
    @Mock
    private GaitSessionRepository sessionRepository;

    @Mock
    private FootstepRecordingService recordingService;

    private FootstepController controller;

    @BeforeEach
    void setUp() {
        controller = new FootstepController(footstepRepository, sessionRepository, recordingService, null);
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("POST footsteps blocks CUSTOMER from injecting steps into another customer's session (IDOR)")
    void testRecordFootstepBlocksCustomerIdor() {
        GaitSessionEntity victimSession = GaitSessionEntity.builder()
                .id("sess-victim")
                .customer(CustomerEntity.builder().id("CUST-8802").build())
                .build();
        when(sessionRepository.findWithCustomerById("sess-victim")).thenReturn(Optional.of(victimSession));

        UsernamePasswordAuthenticationToken attacker = new UsernamePasswordAuthenticationToken(
                "patient_le", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_CUSTOMER"))
        );
        attacker.setDetails("CUST-8801");
        SecurityContextHolder.getContext().setAuthentication(attacker);

        FootstepRawDataDto payload = FootstepRawDataDto.builder()
                .stepId(1)
                .footSide("right")
                .durationMs(500.0)
                .samples(List.of(FSRSampleDto.builder().p0(200.0).build()))
                .build();

        assertEquals(HttpStatus.FORBIDDEN, controller.recordFootstep("sess-victim", payload).getStatusCode());
        verifyNoInteractions(recordingService);

        // ROLE_SERVICE (internal ingestion-service) is permitted
        UsernamePasswordAuthenticationToken serviceAuth = new UsernamePasswordAuthenticationToken(
                "internal-service", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_SERVICE"))
        );
        SecurityContextHolder.getContext().setAuthentication(serviceAuth);
        when(recordingService.record(any(), any(), any()))
                .thenReturn(FootstepMeasurementEntity.builder().id("step-1").session(victimSession).build());

        assertEquals(HttpStatus.CREATED, controller.recordFootstep("sess-victim", payload).getStatusCode());
    }
}
