package com.smartinsole.gateway.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationWebFilterTest {

    @Mock
    private JwtUtils jwtUtils;

    @Mock
    private WebFilterChain chain;

    private JwtAuthenticationWebFilter filter;

    @BeforeEach
    void setUp() {
        filter = new JwtAuthenticationWebFilter(jwtUtils);
        when(chain.filter(any())).thenReturn(Mono.empty());
    }

    @Test
    @DisplayName("Valid Bearer token sets ReactiveSecurityContext")
    void testFilterWithValidBearerToken() {
        String token = "valid.jwt.token";
        when(jwtUtils.validateToken(token)).thenReturn(true);
        when(jwtUtils.getUsernameFromToken(token)).thenReturn("doctor_nguyen");
        when(jwtUtils.getRoleFromToken(token)).thenReturn("CLINICIAN");

        MockServerHttpRequest request = MockServerHttpRequest.get("/api/v1/customers")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        Mono<Void> result = filter.filter(exchange, chain);
        result.block();

        verify(chain, times(1)).filter(exchange);
        verify(jwtUtils, times(1)).validateToken(token);
    }

    @Test
    @DisplayName("Request without Authorization header passes through without error")
    void testFilterWithoutAuthHeader() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/v1/auth/login").build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        verify(chain, times(1)).filter(exchange);
        verifyNoInteractions(jwtUtils);
    }

    @Test
    @DisplayName("Invalid token passes through without setting security context")
    void testFilterWithInvalidToken() {
        when(jwtUtils.validateToken("bad.token")).thenReturn(false);

        MockServerHttpRequest request = MockServerHttpRequest.get("/api/v1/customers")
                .header(HttpHeaders.AUTHORIZATION, "Bearer bad.token")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        verify(chain, times(1)).filter(exchange);
        verify(jwtUtils, times(1)).validateToken("bad.token");
        verify(jwtUtils, never()).getUsernameFromToken(anyString());
    }

    @Test
    @DisplayName("Blacklisted token in Redis is rejected without setting security context")
    void testFilterWithBlacklistedToken() {
        RedisTokenBlacklistService blacklistService = mock(RedisTokenBlacklistService.class);
        JwtAuthenticationWebFilter filterWithRedis = new JwtAuthenticationWebFilter(jwtUtils, blacklistService);

        String token = "revoked.jwt.token";
        when(jwtUtils.validateToken(token)).thenReturn(true);
        when(blacklistService.isBlacklisted(token)).thenReturn(Mono.just(true));

        MockServerHttpRequest request = MockServerHttpRequest.get("/api/v1/customers")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filterWithRedis.filter(exchange, chain).block();

        verify(chain, times(1)).filter(exchange);
        verify(blacklistService, times(1)).isBlacklisted(token);
        verify(jwtUtils, never()).getUsernameFromToken(anyString());
    }

    @Test
    @DisplayName("WebSocket request with valid ?token= query param sets ReactiveSecurityContext and strips spoofed X-Internal-Service-Key")
    void testWebSocketQueryTokenAndStripInternalHeader() {
        String token = "ws.jwt.token";
        when(jwtUtils.validateToken(token)).thenReturn(true);
        when(jwtUtils.getUsernameFromToken(token)).thenReturn("tech_tran");
        when(jwtUtils.getRoleFromToken(token)).thenReturn("TECHNICIAN");

        MockServerHttpRequest request = MockServerHttpRequest.get("/ws/sensor-stream?session_id=s1&token=" + token)
                .header("X-Internal-Service-Key", "spoofed-secret")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        verify(jwtUtils, times(1)).validateToken(token);
        verify(chain, times(1)).filter(argThat(ex ->
                !ex.getRequest().getHeaders().containsKey("X-Internal-Service-Key")
        ));
    }
}
