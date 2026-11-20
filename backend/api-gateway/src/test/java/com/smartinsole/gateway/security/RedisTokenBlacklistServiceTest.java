package com.smartinsole.gateway.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.ReactiveValueOperations;
import reactor.core.publisher.Mono;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RedisTokenBlacklistServiceTest {

    @Mock
    private ReactiveStringRedisTemplate redisTemplate;

    @Mock
    private ReactiveValueOperations<String, String> valueOps;

    private RedisTokenBlacklistService service;

    @BeforeEach
    void setUp() {
        service = new RedisTokenBlacklistService(redisTemplate);
    }

    @Test
    @DisplayName("Blacklist token stores key in Redis with remaining TTL")
    void testBlacklistToken() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.set(eq("auth:blacklist:jwt-123"), eq("revoked"), any(Duration.class)))
                .thenReturn(Mono.just(true));

        Boolean res = service.blacklistToken("jwt-123", 60000L).block();
        assertTrue(Boolean.TRUE.equals(res));
        verify(valueOps, times(1)).set(eq("auth:blacklist:jwt-123"), eq("revoked"), eq(Duration.ofMillis(60000L)));
    }

    @Test
    @DisplayName("Check token blacklist returns true for revoked token and false otherwise")
    void testIsBlacklisted() {
        when(redisTemplate.hasKey("auth:blacklist:revoked-token")).thenReturn(Mono.just(true));
        when(redisTemplate.hasKey("auth:blacklist:active-token")).thenReturn(Mono.just(false));

        assertTrue(Boolean.TRUE.equals(service.isBlacklisted("revoked-token").block()));
        assertFalse(Boolean.TRUE.equals(service.isBlacklisted("active-token").block()));
    }

    @Test
    @DisplayName("Rate limiter increments counter, sets TTL on first call, and blocks when exceeding limit")
    void testCheckRateLimit() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.increment("auth:ratelimit:login:dr_nguyen"))
                .thenReturn(Mono.just(1L))
                .thenReturn(Mono.just(16L));
        when(redisTemplate.expire(eq("auth:ratelimit:login:dr_nguyen"), any(Duration.class)))
                .thenReturn(Mono.just(true));

        // 1st attempt -> allowed & sets expire
        Boolean first = service.checkRateLimit("login:dr_nguyen", 15, Duration.ofMinutes(1)).block();
        assertTrue(Boolean.TRUE.equals(first));
        verify(redisTemplate, times(1)).expire(eq("auth:ratelimit:login:dr_nguyen"), eq(Duration.ofMinutes(1)));

        // 16th attempt -> blocked (> 15)
        Boolean sixteenth = service.checkRateLimit("login:dr_nguyen", 15, Duration.ofMinutes(1)).block();
        assertFalse(Boolean.TRUE.equals(sixteenth));
    }

    @Test
    @DisplayName("Graceful fallback when Redis template is null or throws error")
    void testGracefulFallback() {
        RedisTokenBlacklistService nullRedisService = new RedisTokenBlacklistService(null);
        assertFalse(Boolean.TRUE.equals(nullRedisService.blacklistToken("tok", 1000L).block()));
        assertFalse(Boolean.TRUE.equals(nullRedisService.isBlacklisted("tok").block()));
        assertTrue(Boolean.TRUE.equals(nullRedisService.checkRateLimit("user", 5, Duration.ofSeconds(60)).block()));
    }
}
