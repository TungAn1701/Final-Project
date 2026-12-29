package com.smartinsole.customer.service;

import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.FootstepSamplesEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.AiInferenceClientService.AiUnavailableException;
import com.smartinsole.customer.service.SessionStepQueueService.HeldSteps;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SessionFinalizerTest {

    @Mock private SessionStepQueueService queue;
    @Mock private GaitSessionRepository sessionRepository;
    @Mock private FootstepMeasurementRepository footstepRepository;
    @Mock private AiInferenceClientService ai;
    @Mock private FootstepRecordingService recording;

    private SessionFinalizer finalizer;
    private final GaitSessionEntity session = GaitSessionEntity.builder().id("s1").status("RECORDING").build();
    private final List<FootstepRawDataDto> steps = List.of(step("u1", 1, "right"), step("u2", 2, "right"));

    private static FootstepRawDataDto step(String uid, int id, String side) {
        return FootstepRawDataDto.builder().sessionId("s1").stepUid(uid).stepId(id).footSide(side).samplingRateHz(50)
                .samples(List.of(
                        FSRSampleDto.builder().timestampMs(1000).p0(10).p3(3).build(),
                        FSRSampleDto.builder().timestampMs(1020).p0(90).p3(7).build()))
                .build();
    }

    @BeforeEach
    void setUp() {
        finalizer = new SessionFinalizer(queue, sessionRepository, ai, recording);
        lenient().when(queue.tryLock(eq("s1"), anyString())).thenReturn(true);
        lenient().when(queue.read(eq("s1"), anyInt())).thenReturn(new HeldSteps(steps, 2));
        lenient().when(sessionRepository.findWithCustomerById("s1")).thenReturn(Optional.of(session));
    }

    @Test
    @DisplayName("Steps leave Redis only after they were stored")
    void acknowledgesAfterStoring() {
        when(ai.predictSession(eq(steps), any())).thenReturn(List.of(Optional.empty(), Optional.empty()));

        finalizer.finalizeSession("s1", 5);

        InOrder order = inOrder(recording, queue);
        order.verify(recording).recordSession(eq("s1"), eq(steps), anyList());
        order.verify(queue).acknowledge(eq("s1"), anyString(), eq(2), eq(5.0));
        order.verify(queue).unlock(eq("s1"), anyString());
    }

    @Test
    @DisplayName("Database failure keeps the steps in Redis and schedules a retry")
    void databaseFailureIsRetried() {
        when(ai.predictSession(any(), any())).thenReturn(List.of(Optional.empty(), Optional.empty()));
        doThrow(new IllegalStateException("db down")).when(recording).recordSession(any(), any(), any());

        finalizer.finalizeSession("s1", 5);

        verify(queue, never()).acknowledge(any(), any(), anyInt(), anyDouble());
        verify(queue).postpone(eq("s1"), any());
        verify(queue).unlock(eq("s1"), anyString());
    }

    @Test
    @DisplayName("AI outage is retried, then the steps are stored without a diagnosis")
    void aiOutage() {
        when(ai.predictSession(any(), any())).thenThrow(new AiUnavailableException("down", null));
        when(queue.countFailure("s1")).thenReturn(1L, (long) SessionFinalizer.MAX_AI_ATTEMPTS);

        finalizer.finalizeSession("s1", 5);
        verifyNoInteractions(recording);
        verify(queue, never()).acknowledge(any(), any(), anyInt(), anyDouble());

        finalizer.finalizeSession("s1", 6);
        verify(recording).recordSession("s1", steps, List.of(Optional.empty(), Optional.empty()));
        verify(queue).acknowledge(eq("s1"), anyString(), eq(2), eq(6.0));
    }

    @Test
    @DisplayName("Another instance holds the session: nothing is touched")
    void lockedElsewhere() {
        when(queue.tryLock(eq("s1"), anyString())).thenReturn(false);
        finalizer.finalizeSession("s1", 5);
        verify(queue, never()).read(any(), anyInt());
        verify(queue, never()).unlock(any(), any());
    }

    @Test
    @DisplayName("Repeating a stored session adds nothing; an abandoned session is closed; left only gives no diagnosis")
    void recordSessionIsRepeatable() {
        FootstepRecordingService real = new FootstepRecordingService(footstepRepository, sessionRepository, null, ai, null);
        FootstepRawDataDto left = step("u3", 3, "left");
        when(sessionRepository.findByIdForUpdate("s1")).thenReturn(Optional.of(session));
        when(footstepRepository.findAllById(any())).thenReturn(List.of());
        when(footstepRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        FootstepMeasurementEntity saved = FootstepMeasurementEntity.builder()
                .id("u3").session(session).footSide("left").analysisStatus("SKIPPED_LEFT").build();
        when(footstepRepository.findBySessionIdOrderByStepNumberAsc("s1")).thenReturn(List.of(saved));

        real.recordSession("s1", List.of(left), List.of(Optional.empty()));
        assertEquals(1, session.getStepCount());
        assertEquals("COMPLETED", session.getStatus());
        assertEquals("SKIPPED_LEFT", session.getAnalysisStatus());
        assertNull(session.getArchClass());

        when(footstepRepository.findAllById(any())).thenReturn(List.of(saved));
        real.recordSession("s1", List.of(left), List.of(Optional.empty()));
        assertEquals(1, session.getStepCount());
        verify(footstepRepository, times(1)).save(any());
    }

    @Test
    @DisplayName("Raw samples are stored per channel with time from the start of the step")
    void rawSamplesPerChannel() {
        FootstepSamplesEntity raw = FootstepRecordingService.toSamples(
                FootstepMeasurementEntity.builder().id("u1").build(), steps.get(0));
        assertEquals(List.of(0.0, 20.0), raw.getSamples().get("t"));
        assertEquals(List.of(10.0, 90.0), raw.getSamples().get("p0"));
        assertEquals(List.of(3.0, 7.0), raw.getSamples().get("p3"));
        assertEquals(7, raw.getSamples().size());
        assertEquals(1000.0, raw.getStartTimestampMs());
    }
}
