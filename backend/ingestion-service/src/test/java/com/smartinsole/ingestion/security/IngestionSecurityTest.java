package com.smartinsole.ingestion.security;

import com.smartinsole.ingestion.websocket.WebSocketSessionHandshakeInterceptor;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.socket.WebSocketHandler;

import javax.crypto.SecretKey;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class IngestionSecurityTest {

    private static final String SECRET = "SmartOrthoticInsoleSuperSecureSecretKeyForJwtAuthenticationSpringSecurity2026!";

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private String issueToken(String username, String role, String customerId) {
        SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        return Jwts.builder()
                .subject(username)
                .claim("role", role)
                .claim("customerId", customerId)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600_000L))
                .signWith(key)
                .compact();
    }

    @Test
    @DisplayName("Ingestion JwtAuthenticationFilter accepts WS query token and rejects Redis-blacklisted token")
    void testJwtFilterAndBlacklist() throws Exception {
        JwtProvider provider = new JwtProvider(SECRET);
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, redis);

        String token = issueToken("patient_le", "CUSTOMER", "CUST-8801");
        when(redis.hasKey("auth:blacklist:" + token)).thenReturn(false);

        MockHttpServletRequest wsReq = new MockHttpServletRequest("GET", "/ws/sensor-stream");
        wsReq.setParameter("token", token);
        filter.doFilterInternal(wsReq, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals("CUST-8801", SecurityContextHolder.getContext().getAuthentication().getDetails());

        // Revoked token -> rejected
        SecurityContextHolder.clearContext();
        when(redis.hasKey("auth:blacklist:" + token)).thenReturn(true);
        filter.doFilterInternal(wsReq, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    @DisplayName("WebSocket handshake interceptor blocks CUSTOMER connecting to another customer's session")
    @SuppressWarnings("unchecked")
    void testWebSocketHandshakeIdorProtection() {
        RestTemplate restTemplate = mock(RestTemplate.class);
        WebSocketSessionHandshakeInterceptor interceptor = new WebSocketSessionHandshakeInterceptor(new SessionAccessGuard(restTemplate));

        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                "patient_le", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_CUSTOMER"))
        );
        auth.setDetails("CUST-8801");
        SecurityContextHolder.getContext().setAuthentication(auth);

        ServerHttpRequest req = mock(ServerHttpRequest.class);
        when(req.getURI()).thenReturn(URI.create("ws://localhost:8081/ws/sensor-stream?session_id=sess-other&foot_side=right"));
        ServerHttpResponse resp = mock(ServerHttpResponse.class);

        when(restTemplate.exchange(
                contains("/api/v1/sessions/sess-other"),
                eq(HttpMethod.GET),
                any(HttpEntity.class),
                any(ParameterizedTypeReference.class)
        )).thenReturn(ResponseEntity.ok(Map.of("id", "sess-other", "customerId", "CUST-8802")));

        boolean allowed = interceptor.beforeHandshake(req, resp, mock(WebSocketHandler.class), new HashMap<>());
        assertFalse(allowed);
        verify(resp, times(1)).setStatusCode(HttpStatus.FORBIDDEN);

        // A repeated session_id could be read differently by two parsers -> refused outright
        when(req.getURI()).thenReturn(URI.create("ws://localhost:8081/ws/sensor-stream?session_id=&session_id=sess-other"));
        assertFalse(interceptor.beforeHandshake(req, resp, mock(WebSocketHandler.class), new HashMap<>()));
        verify(resp, times(1)).setStatusCode(HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("Session access is denied when customer-service cannot confirm the owner")
    void testAccessGuardFailsClosed() {
        SessionAccessGuard guard = new SessionAccessGuard(new RestTemplate() {
            @Override
            public <T> ResponseEntity<T> exchange(String url, HttpMethod method, HttpEntity<?> entity,
                                                  ParameterizedTypeReference<T> type, Object... vars) {
                throw new org.springframework.web.client.ResourceAccessException("down");
            }
        });
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                "patient_le", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_CUSTOMER")));
        auth.setDetails("CUST-8801");
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, guard.check("sess-1", auth));
        assertEquals(HttpStatus.BAD_REQUEST, guard.check("../customers", auth));
    }
}
