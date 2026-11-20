package com.smartinsole.gateway.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.time.Duration;

@Slf4j
@Service
public class RedisTokenBlacklistService {

    public static final String BLACKLIST_KEY_PREFIX = "auth:blacklist:";
    public static final String RATELIMIT_KEY_PREFIX = "auth:ratelimit:";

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
     * Fixed-window rate limiter backed by Redis atomic INCR + EXPIRE.
     *
     * @param identifier  Subject identifier (e.g. username or IP)
     * @param maxRequests Maximum allowed requests within window
     * @param window      Time window duration
     * @return true if request is allowed, false if rate-limited
     */
    public Mono<Boolean> checkRateLimit(String identifier, int maxRequests, Duration window) {
        if (redisTemplate == null || identifier == null || identifier.isBlank()) {
            return Mono.just(true);
        }
        String key = RATELIMIT_KEY_PREFIX + identifier;
        return redisTemplate.opsForValue()
                .increment(key)
                .flatMap(count -> {
                    if (count == 1L) {
                        return redisTemplate.expire(key, window)
                                .thenReturn(true);
                    }
                    return Mono.just(count <= maxRequests);
                })
                .defaultIfEmpty(true)
                .onErrorResume(ex -> {
                    log.debug("Redis unavailable for rate limiting, allowing request: {}", ex.getMessage());
                    return Mono.just(true);
                });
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
