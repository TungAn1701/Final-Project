package com.smartinsole.gateway.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.Collections;
import java.util.List;

@Slf4j
@Service
public class RedisTokenBlacklistService {

    public static final String BLACKLIST_KEY_PREFIX = "auth:blacklist:";
    public static final String RATELIMIT_KEY_PREFIX = "auth:ratelimit:";

    /**
     * Atomic Redis Lua script: increments counter, guarantees PEXPIRE TTL is set on creation
     * (and heals any missing TTL), and returns {currentCount, pttlMs} in a single round-trip.
     */
    @SuppressWarnings("rawtypes")
    private static final DefaultRedisScript<List> ATOMIC_RATE_LIMIT_SCRIPT = new DefaultRedisScript<>(
            "local current = redis.call('INCR', KEYS[1]) "
                    + "local ttlMs = tonumber(ARGV[1]) "
                    + "if current == 1 then "
                    + "  redis.call('PEXPIRE', KEYS[1], ttlMs) "
                    + "else "
                    + "  local pttl = redis.call('PTTL', KEYS[1]) "
                    + "  if pttl < 0 then redis.call('PEXPIRE', KEYS[1], ttlMs) end "
                    + "end "
                    + "local rem = redis.call('PTTL', KEYS[1]) "
                    + "if rem < 0 then rem = ttlMs end "
                    + "return {current, rem}",
            List.class
    );

    public record RateLimitResult(boolean allowed, long limit, long remaining, long retryAfterSeconds) {
        public static RateLimitResult allow(long limit) {
            return new RateLimitResult(true, limit, Math.max(0L, limit - 1L), 0L);
        }
    }

    private final ReactiveStringRedisTemplate redisTemplate;

    @Autowired
    public RedisTokenBlacklistService(@Autowired(required = false) ReactiveStringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * Revokes a JWT token by storing it in Redis until its natural expiration time.
     */
    public Mono<Boolean> blacklistToken(String token, long ttlMs) {
        if (redisTemplate == null || token == null || token.isBlank()) {
            return Mono.just(false);
        }
        long effectiveTtl = Math.max(ttlMs, 1000L);
        String key = BLACKLIST_KEY_PREFIX + token;
        return redisTemplate.opsForValue()
                .set(key, "revoked", Duration.ofMillis(effectiveTtl))
                .doOnSuccess(ok -> log.info("Blacklisted JWT token in Redis (TTL: {} ms)", effectiveTtl))
                .onErrorResume(ex -> {
                    log.warn("Redis unavailable while blacklisting token: {}", ex.getMessage());
                    return Mono.just(false);
                });
    }

    /**
     * Checks whether a JWT token has been revoked in Redis.
     */
    public Mono<Boolean> isBlacklisted(String token) {
        if (redisTemplate == null || token == null || token.isBlank()) {
            return Mono.just(false);
        }
        String key = BLACKLIST_KEY_PREFIX + token;
        return redisTemplate.hasKey(key)
                .defaultIfEmpty(false)
                .onErrorResume(ex -> {
                    log.debug("Redis unavailable while checking token blacklist: {}", ex.getMessage());
                    return Mono.just(false);
                });
    }

    /**
     * Atomic Redis Lua rate limiter returning allowance, remaining quota, and Retry-After seconds.
     */
    public Mono<RateLimitResult> evaluateRateLimit(String identifier, int maxRequests, Duration window) {
        if (redisTemplate == null || identifier == null || identifier.isBlank()) {
            return Mono.just(RateLimitResult.allow(maxRequests));
        }
        String key = RATELIMIT_KEY_PREFIX + identifier;
        long windowMs = Math.max(1000L, window.toMillis());
        return redisTemplate.execute(
                        ATOMIC_RATE_LIMIT_SCRIPT,
                        Collections.singletonList(key),
                        Collections.singletonList(String.valueOf(windowMs))
                )
                .next()
                .map(res -> {
                    long count = res != null && !res.isEmpty() ? ((Number) res.get(0)).longValue() : 1L;
                    long pttlMs = res != null && res.size() > 1 ? ((Number) res.get(1)).longValue() : windowMs;
                    boolean allowed = count <= maxRequests;
                    long remaining = Math.max(0L, maxRequests - count);
                    long retryAfterSec = allowed ? 0L : Math.max(1L, (pttlMs + 999L) / 1000L);
                    return new RateLimitResult(allowed, maxRequests, remaining, retryAfterSec);
                })
                .defaultIfEmpty(RateLimitResult.allow(maxRequests))
                .onErrorResume(ex -> {
                    log.debug("Redis unavailable for rate limiting, allowing request: {}", ex.getMessage());
                    return Mono.just(RateLimitResult.allow(maxRequests));
                });
    }

    /**
     * Boolean convenience wrapper backed by atomic Lua rate limiting.
     */
    public Mono<Boolean> checkRateLimit(String identifier, int maxRequests, Duration window) {
        return evaluateRateLimit(identifier, maxRequests, window).map(RateLimitResult::allowed);
    }

    /**
     * Resets the rate limit counter for a subject after successful authentication.
     */
    public Mono<Boolean> resetRateLimit(String identifier) {
        if (redisTemplate == null || identifier == null || identifier.isBlank()) {
            return Mono.just(false);
        }
        String key = RATELIMIT_KEY_PREFIX + identifier;
        return redisTemplate.delete(key)
                .map(deleted -> deleted != null && deleted > 0)
                .defaultIfEmpty(false)
                .onErrorResume(ex -> {
                    log.debug("Redis unavailable while resetting rate limit: {}", ex.getMessage());
                    return Mono.just(false);
                });
    }
}
