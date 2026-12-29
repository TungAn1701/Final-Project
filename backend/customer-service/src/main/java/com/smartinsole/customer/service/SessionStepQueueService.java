package com.smartinsole.customer.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.queue.SessionStepQueue;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations.TypedTuple;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Reading side of the footsteps that ingestion-service holds in Redis (see {@link SessionStepQueue}). */
@Slf4j
@Component
public class SessionStepQueueService {

    static final Duration LOCK_TTL = Duration.ofMinutes(2);
    private static final RedisScript<Long> ACKNOWLEDGE =
            new DefaultRedisScript<>(SessionStepQueue.ACKNOWLEDGE_LUA, Long.class);
    private static final RedisScript<Long> UNLOCK =
            new DefaultRedisScript<>(SessionStepQueue.UNLOCK_LUA, Long.class);

    /** One read from the list: entries counts every list item, including unreadable ones that were skipped. */
    public record HeldSteps(List<FootstepRawDataDto> steps, int entries) {
    }

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public SessionStepQueueService(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** False as well when Redis cannot be reached: the idle timeout then ends the session later. */
    public boolean hasHeldSteps(String sessionId) {
        try {
            Long size = redis.opsForList().size(SessionStepQueue.stepsKey(sessionId));
            return size != null && size > 0;
        } catch (Exception e) {
            log.warn("Could not check held footsteps of session {}: {}", sessionId, e.getMessage());
            return false;
        }
    }

    public void markDue(String sessionId) {
        postpone(sessionId, Duration.ZERO);
    }

    public void postpone(String sessionId, Duration delay) {
        redis.opsForZSet().add(SessionStepQueue.PENDING_KEY, sessionId,
                System.currentTimeMillis() + delay.toMillis());
    }

    public Set<TypedTuple<String>> dueSessions(int limit) {
        Set<TypedTuple<String>> due = redis.opsForZSet().rangeByScoreWithScores(
                SessionStepQueue.PENDING_KEY, 0, System.currentTimeMillis(), 0, limit);
        return due != null ? due : Set.of();
    }

    public boolean tryLock(String sessionId, String token) {
        return Boolean.TRUE.equals(
                redis.opsForValue().setIfAbsent(SessionStepQueue.lockKey(sessionId), token, LOCK_TTL));
    }

    public void unlock(String sessionId, String token) {
        redis.execute(UNLOCK, List.of(SessionStepQueue.lockKey(sessionId)), token);
    }

    public HeldSteps read(String sessionId, int max) {
        List<String> raw = redis.opsForList().range(SessionStepQueue.stepsKey(sessionId), 0, max - 1L);
        List<FootstepRawDataDto> steps = new ArrayList<>();
        if (raw == null) {
            return new HeldSteps(steps, 0);
        }
        for (String json : raw) {
            try {
                steps.add(objectMapper.readValue(json, FootstepRawDataDto.class));
            } catch (JsonProcessingException e) {
                log.error("Skipped an unreadable footstep of session {}: {}", sessionId, e.getOriginalMessage());
            }
        }
        return new HeldSteps(steps, raw.size());
    }

    /** Removes the stored entries. A session made due again since dueScore was read stays pending. */
    public void acknowledge(String sessionId, String token, int entries, double dueScore) {
        Long left = redis.execute(
                ACKNOWLEDGE,
                List.of(SessionStepQueue.stepsKey(sessionId), SessionStepQueue.PENDING_KEY,
                        SessionStepQueue.lockKey(sessionId), SessionStepQueue.attemptsKey(sessionId)),
                sessionId, token, String.valueOf(entries), String.valueOf((long) dueScore));
        if (left != null && left < 0) {
            log.warn("Lock of session {} expired while it was stored; its footsteps will be checked again", sessionId);
        }
    }

    public long countFailure(String sessionId) {
        String key = SessionStepQueue.attemptsKey(sessionId);
        Long attempts = redis.opsForValue().increment(key);
        redis.expire(key, Duration.ofHours(1));
        return attempts != null ? attempts : 1;
    }
}
