package com.smartinsole.gateway.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.ReactiveValueOperations;
import org.springframework.data.redis.core.script.RedisScript;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.List;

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
    @DisplayName("Atomic Lua rate limiter tracks quota, computes remaining/retryAfter, and blocks when exceeding limit")
    @SuppressWarnings("unchecked")
    void testCheckRateLimit() {
        when(redisTemplate.execute(any(RedisScript.class), eq(List.of("auth:ratelimit:login:dr_nguyen")), eq(List.of("60000"))))
                .thenReturn(Flux.just(List.of(1L, 60000L)))
                .thenReturn(Flux.just(List.of(16L, 42500L)));

        // 1st attempt -> allowed with 14 remaining
        RedisTokenBlacklistService.RateLimitResult first =
                service.evaluateRateLimit("login:dr_nguyen", 15, Duration.ofMinutes(1)).block();
        assertNotNull(first);
        assertTrue(first.allowed());
        assertEquals(15L, first.limit());
        assertEquals(14L, first.remaining());
        assertEquals(0L, first.retryAfterSeconds());

        // 16th attempt -> blocked (> 15) with Retry-After rounded up to 43s
        RedisTokenBlacklistService.RateLimitResult sixteenth =
                service.evaluateRateLimit("login:dr_nguyen", 15, Duration.ofMinutes(1)).block();
        assertNotNull(sixteenth);
        assertFalse(sixteenth.allowed());
        assertEquals(0L, sixteenth.remaining());
        assertEquals(43L, sixteenth.retryAfterSeconds());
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
