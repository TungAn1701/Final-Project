package com.smartinsole.customer.service;

import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.service.AiInferenceClientService.AiStepPrediction;
import com.smartinsole.customer.service.AiInferenceClientService.AiUnavailableException;
import com.smartinsole.customer.service.SessionStepQueueService.HeldSteps;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.ZSetOperations.TypedTuple;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Stores ended sessions in the background, a few at a time: one AI call and one transaction per batch of steps.
 * Footsteps leave Redis only after the transaction has committed, so any failure is simply tried again.
 */
@Slf4j
@Component
public class SessionFinalizer {

    static final int WORKERS = 4;
    static final int MAX_STEPS_PER_BATCH = 500;
    /** After this many failed AI calls the steps are stored without a diagnosis (raw samples included). */
    static final int MAX_AI_ATTEMPTS = 5;

    private final SessionStepQueueService queue;
    private final GaitSessionRepository sessionRepository;
    private final AiInferenceClientService aiInferenceClient;
    private final FootstepRecordingService recordingService;
    private final ExecutorService workers = Executors.newFixedThreadPool(WORKERS);
    private final Set<String> inFlight = ConcurrentHashMap.newKeySet();

    public SessionFinalizer(
            SessionStepQueueService queue,
            GaitSessionRepository sessionRepository,
            AiInferenceClientService aiInferenceClient,
            FootstepRecordingService recordingService
    ) {
        this.queue = queue;
        this.sessionRepository = sessionRepository;
        this.aiInferenceClient = aiInferenceClient;
        this.recordingService = recordingService;
    }

    @Scheduled(fixedDelay = 300)
    public void startDueSessions() {
        if (inFlight.size() >= WORKERS) {
            return;
        }
        try {
            for (TypedTuple<String> due : queue.dueSessions(WORKERS * 2)) {
                String sessionId = due.getValue();
                if (inFlight.size() >= WORKERS) {
                    return;
                }
                if (sessionId == null || due.getScore() == null || !inFlight.add(sessionId)) {
                    continue;
                }
                double dueScore = due.getScore();
                workers.submit(() -> {
                    try {
                        finalizeSession(sessionId, dueScore);
                    } finally {
                        inFlight.remove(sessionId);
                    }
                });
            }
        } catch (Exception e) {
            log.warn("Could not look for ended sessions: {}", e.getMessage());
        }
    }

    void finalizeSession(String sessionId, double dueScore) {
        String token = UUID.randomUUID().toString();
        try {
            if (!queue.tryLock(sessionId, token)) {
                return;
            }
            try {
                store(sessionId, token, dueScore);
            } catch (Exception e) {
                long attempt = queue.countFailure(sessionId);
                queue.postpone(sessionId, backoff(attempt));
                log.warn("Session {} not stored yet (attempt {}), will retry: {}", sessionId, attempt, e.getMessage());
            } finally {
                queue.unlock(sessionId, token);
            }
        } catch (Exception e) {
            log.warn("Redis failed while session {} was being stored, will retry: {}", sessionId, e.getMessage());
        }
    }

    private void store(String sessionId, String token, double dueScore) {
        HeldSteps held = queue.read(sessionId, MAX_STEPS_PER_BATCH);
        Optional<GaitSessionEntity> session = sessionRepository.findWithCustomerById(sessionId);
        if (session.isEmpty()) {
            log.warn("Dropped {} footsteps: session {} no longer exists", held.entries(), sessionId);
            queue.acknowledge(sessionId, token, held.entries(), dueScore);
            return;
        }
        List<FootstepRawDataDto> steps = held.steps();
        List<Optional<AiStepPrediction>> predictions;
        try {
            predictions = aiInferenceClient.predictSession(steps, session.get().getCustomer());
        } catch (AiUnavailableException e) {
            if (queue.countFailure(sessionId) < MAX_AI_ATTEMPTS) {
                queue.postpone(sessionId, Duration.ofSeconds(5));
                log.warn("AI unavailable for session {}, will retry: {}", sessionId, e.getMessage());
                return;
            }
            log.error("Storing session {} without a diagnosis: {}", sessionId, e.getMessage());
            predictions = steps.stream().map(s -> Optional.<AiStepPrediction>empty()).toList();
        }
        recordingService.recordSession(sessionId, steps, predictions);
        queue.acknowledge(sessionId, token, held.entries(), dueScore);
        log.info("Stored {} footsteps of session {}", steps.size(), sessionId);
    }

    static Duration backoff(long attempt) {
        return Duration.ofSeconds(Math.min(60, 5 * Math.max(1, attempt)));
    }

    @PreDestroy
    void stop() throws InterruptedException {
        workers.shutdown();
        workers.awaitTermination(10, TimeUnit.SECONDS);
    }
}
