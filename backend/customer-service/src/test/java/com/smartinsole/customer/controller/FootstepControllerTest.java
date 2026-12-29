package com.smartinsole.customer.controller;

import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.dto.FootstepRecordDto;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.AiInferenceClientService;
import com.smartinsole.customer.service.FootstepRecordingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FootstepControllerTest {

    @Mock
    private FootstepMeasurementRepository footstepRepository;

    @Mock
    private GaitSessionRepository sessionRepository;

    @Mock
    private AiInferenceClientService aiInferenceClient;

    private FootstepController controller;

    private FootstepController controllerWith(AiInferenceClientService ai) {
        return new FootstepController(footstepRepository, sessionRepository,
                new FootstepRecordingService(footstepRepository, sessionRepository, null, ai, null), null);
    }

    @BeforeEach
    void setUp() {
        controller = controllerWith(null);
    }

    @Test
    @DisplayName("Record footstep: session not found")
    void testRecordFootstepSessionNotFound() {
        when(sessionRepository.findWithCustomerById("s-none")).thenReturn(Optional.empty());

        FootstepRawDataDto raw = FootstepRawDataDto.builder().stepId(1).build();
        ResponseEntity<FootstepRecordDto> resp = controller.recordFootstep("s-none", raw);

        assertEquals(HttpStatus.NOT_FOUND, resp.getStatusCode());
    }

    @Test
    @DisplayName("Record footstep calculates peak pressures, avg total pressure, and increments step count")
    void testRecordFootstepSuccess() {
        CustomerEntity customer = CustomerEntity.builder().id("cust-1").fullName("Nam").build();
        GaitSessionEntity session = GaitSessionEntity.builder()
                .id("sess-1")
                .customer(customer)
                .stepCount(5)
                .build();

        when(sessionRepository.findWithCustomerById("sess-1")).thenReturn(Optional.of(session));
        when(sessionRepository.findByIdForUpdate("sess-1")).thenReturn(Optional.of(session));

        FSRSampleDto s1 = FSRSampleDto.builder().p0(290.0).p1(20.0).p2(30.0).p3(40.0).p4(50.0).p5(60.0).build();
        FSRSampleDto s2 = FSRSampleDto.builder().p0(150.0).p1(240.0).p2(180.0).p3(120.0).p4(90.0).p5(70.0).build();

        FootstepRawDataDto raw = FootstepRawDataDto.builder()
                .sessionId("sess-1")
                .stepId(6)
                .footSide("right")
                .durationMs(640.0)
                .samples(List.of(s1, s2))
                .build();

        when(footstepRepository.save(any(FootstepMeasurementEntity.class))).thenAnswer(inv -> {
            FootstepMeasurementEntity entity = inv.getArgument(0);
            entity.setRecordedAt(LocalDateTime.now());
            return entity;
        });

        ResponseEntity<FootstepRecordDto> resp = controller.recordFootstep("sess-1", raw);

        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertNotNull(resp.getBody());
        assertEquals("sess-1", resp.getBody().getSessionId());
        assertEquals(6, resp.getBody().getStepNumber());
        assertEquals(290.0, resp.getBody().getPeakPressureP0());
        assertEquals(240.0, resp.getBody().getPeakPressureP1());
        assertEquals(6, session.getStepCount());
    }

    @Test
    @DisplayName("Right-foot step calls Strategy 1-3-1-1 AI service and persists ML + 7 CAD specs")
    void testRecordRightFootstepWithAiInference() {
        FootstepController aiController = controllerWith(aiInferenceClient);
        CustomerEntity customer = CustomerEntity.builder()
                .id("CUST-8801").fullName("Nam").shoeSizeEu(42.0).weightKg(74.0).heightCm(175.0).build();
        GaitSessionEntity session = GaitSessionEntity.builder().id("sess-ai").customer(customer).build();

        when(sessionRepository.findWithCustomerById("sess-ai")).thenReturn(Optional.of(session));
        when(sessionRepository.findByIdForUpdate("sess-ai")).thenReturn(Optional.of(session));

        AiInferenceClientService.AiStepPrediction pred = AiInferenceClientService.AiStepPrediction.builder()
                .validStep(true)
                .validConfidence(0.96)
                .archClass(2)
                .archLabelVi("Bàn chân bẹt (Pes Planus)")
                .archIndexPredicted(0.305)
                .flatFootBinaryProb(0.89)
                .flatFootScreening(true)
                .archProbabilities(AiInferenceClientService.ArchProbs.builder()
                        .highArch(0.02).normalArch(0.09).flatFoot(0.89).build())
                .cadInsoleMmShore(AiInferenceClientService.CadSpec.builder()
                        .archHeightMm(18.4).heelWedgeDeg(5.4).heelCupDepthMm(13.2)
                        .metaDomeMm(0.08).shoreArchA(69.5).shoreHeelA(49.7).shoreForeA(41.8).build())
                .build();

        when(aiInferenceClient.predictStep(any(), eq(customer))).thenReturn(Optional.of(pred));

        final FootstepMeasurementEntity[] savedHolder = new FootstepMeasurementEntity[1];
        when(footstepRepository.save(any(FootstepMeasurementEntity.class))).thenAnswer(inv -> {
            FootstepMeasurementEntity entity = inv.getArgument(0);
            entity.setRecordedAt(LocalDateTime.now());
            savedHolder[0] = entity;
            return entity;
        });
        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("sess-ai"))
                .thenAnswer(inv -> List.of(savedHolder[0]));
        when(sessionRepository.save(any(GaitSessionEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        FSRSampleDto s1 = FSRSampleDto.builder().p0(168.0).p1(95.0).p2(22.0).p3(21.0).p4(19.0).p5(52.0).build();
        FootstepRawDataDto raw = FootstepRawDataDto.builder()
                .sessionId("sess-ai").stepId(1).footSide("right").durationMs(650.0).samples(List.of(s1)).build();

        ResponseEntity<FootstepRecordDto> resp = aiController.recordFootstep("sess-ai", raw);

        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertEquals("ANALYZED", resp.getBody().getAnalysisStatus());
        assertEquals(2, resp.getBody().getArchClass());
        assertEquals(18.4, resp.getBody().getCadInsoleSpec().getArchHeightMm());
        assertEquals("ANALYZED", session.getAnalysisStatus());
        assertEquals(2, session.getArchClass());
        assertEquals(18.4, session.getCadArchHeightMm());
    }

    @Test
    @DisplayName("Left-foot step skips AI inference and is marked SKIPPED_LEFT")
    void testRecordLeftFootstepSkipsAi() {
        FootstepController aiController = controllerWith(aiInferenceClient);
        CustomerEntity customer = CustomerEntity.builder().id("CUST-8801").fullName("Nam").build();
        GaitSessionEntity session = GaitSessionEntity.builder().id("sess-left").customer(customer).build();

        when(sessionRepository.findWithCustomerById("sess-left")).thenReturn(Optional.of(session));
        when(sessionRepository.findByIdForUpdate("sess-left")).thenReturn(Optional.of(session));
        when(footstepRepository.save(any(FootstepMeasurementEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("sess-left")).thenReturn(List.of());
        when(sessionRepository.save(any(GaitSessionEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        FSRSampleDto s1 = FSRSampleDto.builder().p0(165.0).p1(92.0).p2(20.0).p3(10.0).p4(12.0).p5(25.0).build();
        FootstepRawDataDto raw = FootstepRawDataDto.builder()
                .sessionId("sess-left").stepId(1).footSide("left").durationMs(610.0).samples(List.of(s1)).build();

        ResponseEntity<FootstepRecordDto> resp = aiController.recordFootstep("sess-left", raw);

        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertEquals("SKIPPED_LEFT", resp.getBody().getAnalysisStatus());
        verify(aiInferenceClient, never()).predictStep(any(), any());
    }

    @Test
    @DisplayName("AI service failure still persists raw footstep with FAILED analysisStatus")
    void testRecordFootstepAiFallbackOnTimeout() {
        FootstepController aiController = controllerWith(aiInferenceClient);
        CustomerEntity customer = CustomerEntity.builder().id("CUST-8801").fullName("Nam").build();
        GaitSessionEntity session = GaitSessionEntity.builder().id("sess-fail").customer(customer).build();

        when(sessionRepository.findWithCustomerById("sess-fail")).thenReturn(Optional.of(session));
        when(sessionRepository.findByIdForUpdate("sess-fail")).thenReturn(Optional.of(session));
        when(aiInferenceClient.predictStep(any(), eq(customer))).thenReturn(Optional.empty());
        when(footstepRepository.save(any(FootstepMeasurementEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("sess-fail")).thenReturn(List.of());
        when(sessionRepository.save(any(GaitSessionEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        FSRSampleDto s1 = FSRSampleDto.builder().p0(170.0).p1(98.0).p2(19.0).p3(5.0).p4(11.0).p5(21.0).build();
        FootstepRawDataDto raw = FootstepRawDataDto.builder()
                .sessionId("sess-fail").stepId(1).footSide("right").durationMs(620.0).samples(List.of(s1)).build();

        ResponseEntity<FootstepRecordDto> resp = aiController.recordFootstep("sess-fail", raw);

        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertEquals("FAILED", resp.getBody().getAnalysisStatus());
        assertEquals(170.0, resp.getBody().getPeakPressureP0());
    }

    @Test
    @DisplayName("Session with only rejected steps gets NO_VALID_STEPS and no diagnosis or CAD values")
    void testInvalidStepsGiveNoDiagnosis() {
        GaitSessionEntity session = GaitSessionEntity.builder()
                .id("sess-bad").customer(CustomerEntity.builder().id("CUST-1").build()).build();
        when(sessionRepository.findWithCustomerById("sess-bad")).thenReturn(Optional.of(session));
        when(sessionRepository.findByIdForUpdate("sess-bad")).thenReturn(Optional.of(session));
        when(aiInferenceClient.predictStep(any(), any())).thenReturn(Optional.of(
                AiInferenceClientService.AiStepPrediction.builder().validStep(false).archClass(2).archIndexPredicted(0.3).build()));
        when(footstepRepository.save(any(FootstepMeasurementEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("sess-bad")).thenReturn(List.of(
                FootstepMeasurementEntity.builder().footSide("right").analysisStatus("INVALID_STEP")
                        .validStep(false).archClass(2).archIndexPredicted(0.3).build()));

        controllerWith(aiInferenceClient).recordFootstep("sess-bad", FootstepRawDataDto.builder()
                .stepId(1).footSide("right").samples(List.of(new FSRSampleDto())).build());

        assertEquals("NO_VALID_STEPS", session.getAnalysisStatus());
        assertNull(session.getArchClass());
        assertNull(session.getCadArchHeightMm());
    }

    @Test
    @DisplayName("Repeated delivery of the same step is stored and counted once")
    void testRepeatedDeliveryCountedOnce() {
        GaitSessionEntity session = GaitSessionEntity.builder()
                .id("sess-rep").customer(CustomerEntity.builder().id("CUST-1").build()).stepCount(1).build();
        when(sessionRepository.findWithCustomerById("sess-rep")).thenReturn(Optional.of(session));
        when(sessionRepository.findByIdForUpdate("sess-rep")).thenReturn(Optional.of(session));
        when(footstepRepository.findAllById(List.of("uid-1"))).thenReturn(List.of(
                FootstepMeasurementEntity.builder().id("uid-1").session(session).stepNumber(1).footSide("right").build()));

        ResponseEntity<FootstepRecordDto> resp = controller.recordFootstep("sess-rep",
                FootstepRawDataDto.builder().stepUid("uid-1").stepId(1).footSide("right").build());

        assertEquals("uid-1", resp.getBody().getId());
        assertEquals(1, session.getStepCount());
        verify(footstepRepository, never()).save(any());
    }

    @Test
    @DisplayName("Get session analysis endpoint returns aggregated ML summary and footsteps")
    void testGetSessionAnalysis() {
        CustomerEntity customer = CustomerEntity.builder().id("CUST-8801").build();
        GaitSessionEntity session = GaitSessionEntity.builder()
                .id("s-ana")
                .customer(customer)
                .analysisStatus("ANALYZED")
                .archClass(1)
                .archLabel("Vòm bàn chân bình thường (Normal Arch)")
                .archIndexPredicted(0.24)
                .cadArchHeightMm(13.0)
                .build();

        when(sessionRepository.findById("s-ana")).thenReturn(Optional.of(session));
        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("s-ana")).thenReturn(List.of());

        ResponseEntity<Map<String, Object>> resp = controller.getSessionAnalysis("s-ana");
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("ANALYZED", resp.getBody().get("analysisStatus"));
        assertEquals(0.24, resp.getBody().get("archIndexPredicted"));
    }

    @Test
    @DisplayName("List footsteps of a session")
    void testListSessionFootsteps() {
        GaitSessionEntity session = GaitSessionEntity.builder().id("s-1").build();
        FootstepMeasurementEntity m1 = FootstepMeasurementEntity.builder()
                .id("m-1")
                .session(session)
                .stepNumber(1)
                .footSide("right")
                .durationMs(600.0)
                .sampleCount(30)
                .peakPressureP0(250.0)
                .avgTotalPressure(120.0)
                .recordedAt(LocalDateTime.now())
                .build();

        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("s-1")).thenReturn(List.of(m1));

        ResponseEntity<List<FootstepRecordDto>> resp = controller.listSessionFootsteps("s-1");
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals(1, resp.getBody().size());
        assertEquals("m-1", resp.getBody().get(0).getId());
    }

    @Test
    @DisplayName("Health check endpoint")
    void testHealthCheck() {
        ResponseEntity<Object> resp = controller.healthCheck();
        assertEquals(HttpStatus.OK, resp.getStatusCode());
    }
}
