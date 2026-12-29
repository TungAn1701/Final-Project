package com.smartinsole.payment.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PaymentSecurityTest {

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
    @DisplayName("Valid JWT populates SecurityContext with ROLE_CUSTOMER and customerId details")
    void testValidJwtAuthenticates() throws Exception {
        JwtProvider provider = new JwtProvider(SECRET);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider);

        String token = issueToken("patient_le", "CUSTOMER", "CUST-8801");
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer " + token);

        filter.doFilterInternal(req, new MockHttpServletResponse(), mock(FilterChain.class));

        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals("patient_le", SecurityContextHolder.getContext().getAuthentication().getPrincipal());
        assertEquals("CUST-8801", SecurityContextHolder.getContext().getAuthentication().getDetails());
    }

    @Test
    @DisplayName("Blacklisted JWT in Redis is rejected by payment-service filter")
    void testBlacklistedJwtRejected() throws Exception {
        JwtProvider provider = new JwtProvider(SECRET);
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, redis);

        String token = issueToken("patient_le", "CUSTOMER", "CUST-8801");
        when(redis.hasKey("auth:blacklist:" + token)).thenReturn(true);

        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer " + token);

        filter.doFilterInternal(req, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    @DisplayName("Internal service key grants ROLE_SERVICE")
    void testInternalServiceKeyGrantsRoleService() throws Exception {
        JwtProvider provider = new JwtProvider(SECRET);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider);

        ReflectionTestUtils.setField(filter, "internalServiceKey", "smart-insole-internal-service-secret");

        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Internal-Service-Key", "smart-insole-internal-service-secret");

        filter.doFilterInternal(req, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertTrue(SecurityContextHolder.getContext().getAuthentication().getAuthorities()
                .stream().anyMatch(a -> "ROLE_SERVICE".equals(a.getAuthority())));
    }
}
