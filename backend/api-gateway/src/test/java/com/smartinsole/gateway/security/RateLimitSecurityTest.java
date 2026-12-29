package com.smartinsole.gateway.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class RateLimitSecurityTest {

    @Test
    @DisplayName("ClientIpResolver ignores spoofed X-Forwarded-For from public peer but honors private proxy")
    void testClientIpAntiSpoofing() {
        // Public direct client trying to spoof X-Forwarded-For
        MockServerHttpRequest publicReq = MockServerHttpRequest.get("/api/v1/auth/login")
                .remoteAddress(new InetSocketAddress("203.0.113.55", 50000))
                .header("X-Forwarded-For", "1.2.3.4")
                .build();
        assertEquals("203.0.113.55", ClientIpResolver.resolveClientIp(publicReq, true));

        // Private Docker Nginx proxy forwarding real client IP
        MockServerHttpRequest proxyReq = MockServerHttpRequest.get("/api/v1/auth/login")
                .remoteAddress(new InetSocketAddress("172.18.0.5", 45000))
                .header("X-Forwarded-For", "198.51.100.77, 172.18.0.5")
                .build();
        assertEquals("198.51.100.77", ClientIpResolver.resolveClientIp(proxyReq, true));

        // Client sent a forged value, Nginx appended the address it really saw
        MockServerHttpRequest forgedReq = MockServerHttpRequest.get("/api/v1/auth/login")
                .remoteAddress(new InetSocketAddress("172.18.0.5", 45000))
                .header("X-Forwarded-For", "1.2.3.4, 198.51.100.77")
                .build();
        assertEquals("198.51.100.77", ClientIpResolver.resolveClientIp(forgedReq, true));
    }

    @Test
    @DisplayName("GlobalRateLimitWebFilter enforces payment quota and emits standard rate limit headers")
    void testGlobalRateLimitWebFilter() {
        RedisTokenBlacklistService rateService = mock(RedisTokenBlacklistService.class);
        GlobalRateLimitWebFilter filter = new GlobalRateLimitWebFilter(rateService);
        WebFilterChain chain = mock(WebFilterChain.class);
        when(chain.filter(any())).thenReturn(Mono.empty());

        // Allowed request
        when(rateService.evaluateRateLimit(anyString(), eq(30), any(Duration.class)))
                .thenReturn(Mono.just(new RedisTokenBlacklistService.RateLimitResult(true, 30, 29, 0)));
        MockServerWebExchange allowedEx = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/orders/device")
                        .remoteAddress(new InetSocketAddress("127.0.0.1", 12345))
                        .build()
        );
        filter.filter(allowedEx, chain).block();
        assertEquals("30", allowedEx.getResponse().getHeaders().getFirst("X-RateLimit-Limit"));
        assertEquals("29", allowedEx.getResponse().getHeaders().getFirst("X-RateLimit-Remaining"));
        verify(chain, times(1)).filter(allowedEx);

        // Rate-limited request -> 429 + Retry-After
        when(rateService.evaluateRateLimit(anyString(), eq(30), any(Duration.class)))
                .thenReturn(Mono.just(new RedisTokenBlacklistService.RateLimitResult(false, 30, 0, 42)));
        MockServerWebExchange blockedEx = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/orders/device")
                        .remoteAddress(new InetSocketAddress("127.0.0.1", 12345))
                        .build()
        );
        filter.filter(blockedEx, chain).block();
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, blockedEx.getResponse().getStatusCode());
        assertEquals("42", blockedEx.getResponse().getHeaders().getFirst("Retry-After"));
        verify(chain, never()).filter(blockedEx);
    }
}
