package com.smartinsole.ingestion.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    public static final String REDIS_BLACKLIST_PREFIX = "auth:blacklist:";

    private final JwtProvider jwtProvider;
    private final StringRedisTemplate redisTemplate;

    @Value("${internal.service.key:smart-insole-internal-service-secret}")
    private String internalServiceKey = "smart-insole-internal-service-secret";

    @Autowired
    public JwtAuthenticationFilter(
            JwtProvider jwtProvider,
            @Autowired(required = false) StringRedisTemplate redisTemplate
    ) {
        this.jwtProvider = jwtProvider;
        this.redisTemplate = redisTemplate;
    }

    public JwtAuthenticationFilter(JwtProvider jwtProvider) {
        this(jwtProvider, null);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String token = resolveToken(request);
        String serviceKey = request.getHeader("X-Internal-Service-Key");

        if (token != null && !token.isBlank() && jwtProvider.validateToken(token) && !isTokenBlacklisted(token)) {
            String username = jwtProvider.getUsernameFromToken(token);
            String role = jwtProvider.getRoleFromToken(token);
            String customerId = jwtProvider.getCustomerIdFromToken(token);

            SimpleGrantedAuthority authority = new SimpleGrantedAuthority(
                    "ROLE_" + (role != null ? role.toUpperCase() : "CUSTOMER")
            );
            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    username, null, Collections.singletonList(authority)
            );
            if (customerId != null && !customerId.isBlank()) {
                auth.setDetails(customerId);
            }
            SecurityContextHolder.getContext().setAuthentication(auth);
        } else if (isValidInternalServiceKey(serviceKey)) {
            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    "internal-service", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_SERVICE"))
            );
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        filterChain.doFilter(request, response);
    }

    private String resolveToken(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7).trim();
        }
        String uri = request.getRequestURI();
        if (uri != null && uri.startsWith("/ws/")) {
            String queryToken = request.getParameter("token");
            if (queryToken != null && !queryToken.isBlank()) {
                return queryToken.trim();
            }
        }
        return null;
    }

    private boolean isTokenBlacklisted(String token) {
        if (redisTemplate == null) {
            return false;
        }
        try {
            return Boolean.TRUE.equals(redisTemplate.hasKey(REDIS_BLACKLIST_PREFIX + token));
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isValidInternalServiceKey(String candidate) {
        if (candidate == null || internalServiceKey == null || internalServiceKey.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                candidate.getBytes(StandardCharsets.UTF_8),
                internalServiceKey.getBytes(StandardCharsets.UTF_8)
        );
    }
}
