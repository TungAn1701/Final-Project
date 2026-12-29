package com.smartinsole.common.queue;

import java.time.Duration;

/**
 * Redis layout shared by ingestion-service (writes) and customer-service (reads).
 * Segmented footsteps wait in one list per session. PENDING_KEY is a sorted set of session ids whose score is the
 * time (epoch ms) at which the session is due: the end of the session, or IDLE_TIMEOUT after its last activity.
 */
public final class SessionStepQueue {

    public static final String PENDING_KEY = "insole:sessions:pending";
    public static final Duration IDLE_TIMEOUT = Duration.ofMinutes(2);

    private SessionStepQueue() {
    }

    public static String stepsKey(String sessionId) {
        return "insole:session:" + sessionId + ":steps";
    }

    public static String lockKey(String sessionId) {
        return "insole:session:" + sessionId + ":lock";
    }

    public static String attemptsKey(String sessionId) {
        return "insole:session:" + sessionId + ":attempts";
    }

    /** KEYS: steps, pending. ARGV: session id, step JSON, now, idle due time. A session already due stays due. */
    public static final String APPEND_STEP_LUA = """
            redis.call('RPUSH', KEYS[1], ARGV[2])
            local due = redis.call('ZSCORE', KEYS[2], ARGV[1])
            if (not due) or tonumber(due) > tonumber(ARGV[3]) then
              redis.call('ZADD', KEYS[2], ARGV[4], ARGV[1])
            end
            return 1
            """;

    /** KEYS: pending. ARGV: session id, now, idle due time. Postpones a waiting session that is still connected. */
    public static final String KEEP_ALIVE_LUA = """
            local due = redis.call('ZSCORE', KEYS[1], ARGV[1])
            if due and tonumber(due) > tonumber(ARGV[2]) then
              redis.call('ZADD', KEYS[1], ARGV[3], ARGV[1])
            end
            return 1
            """;

    /**
     * KEYS: steps, pending, lock, attempts. ARGV: session id, lock token, number of stored steps, due time read.
     * Removes exactly the steps that were stored, and only while the caller still owns the lock. The session stays
     * pending if it was made due again meanwhile, so an end signal sent during storing is never swallowed.
     */
    public static final String ACKNOWLEDGE_LUA = """
            if redis.call('GET', KEYS[3]) ~= ARGV[2] then
              return -1
            end
            redis.call('LTRIM', KEYS[1], ARGV[3], -1)
            redis.call('DEL', KEYS[4])
            local left = redis.call('LLEN', KEYS[1])
            local due = redis.call('ZSCORE', KEYS[2], ARGV[1])
            if left == 0 and due and tonumber(due) == tonumber(ARGV[4]) then
              redis.call('ZREM', KEYS[2], ARGV[1])
            end
            return left
            """;

    /** KEYS: lock. ARGV: lock token. */
    public static final String UNLOCK_LUA = """
            if redis.call('GET', KEYS[1]) == ARGV[1] then
              return redis.call('DEL', KEYS[1])
            end
            return 0
            """;
}
