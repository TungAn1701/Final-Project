package com.smartinsole.gateway.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.util.Collections;

@Component
public class JwtAuthenticationWebFilter implements WebFilter {

    private final JwtUtils jwtUtils;
    private final RedisTokenBlacklistService blacklistService;

    @Autowired
    public JwtAuthenticationWebFilter(
            JwtUtils jwtUtils,
            @Autowired(required = false) RedisTokenBlacklistService blacklistService
    ) {
        this.jwtUtils = jwtUtils;
        this.blacklistService = blacklistService;
    }

    public JwtAuthenticationWebFilter(JwtUtils jwtUtils) {
        this(jwtUtils, null);
    }

    public static final String INTERNAL_SERVICE_HEADER = "X-Internal-Service-Key";

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        ServerWebExchange sanitizedExchange = exchange;
        if (exchange.getRequest().getHeaders().containsKey(INTERNAL_SERVICE_HEADER)) {
            sanitizedExchange = exchange.mutate()
                    .request(r -> r.headers(headers -> headers.remove(INTERNAL_SERVICE_HEADER)))
                    .build();
        }

        String token = resolveToken(sanitizedExchange);

        if (token != null && !token.isBlank() && jwtUtils.validateToken(token)) {
            final ServerWebExchange targetExchange = sanitizedExchange;
            Mono<Boolean> blacklistedMono = blacklistService != null
                    ? blacklistService.isBlacklisted(token)
                    : Mono.just(false);

            return blacklistedMono.flatMap(isBlacklisted -> {
                if (Boolean.TRUE.equals(isBlacklisted)) {
                    return chain.filter(targetExchange);
                }
                String username = jwtUtils.getUsernameFromToken(token);
                String role = jwtUtils.getRoleFromToken(token);
                SimpleGrantedAuthority authority = new SimpleGrantedAuthority(
                        "ROLE_" + (role != null ? role.toUpperCase() : "USER")
                );

                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                        username, null, Collections.singletonList(authority)
                );

                return chain.filter(targetExchange)
                        .contextWrite(ReactiveSecurityContextHolder.withAuthentication(auth));
            });
        }

        return chain.filter(sanitizedExchange);
    }

    private String resolveToken(ServerWebExchange exchange) {
        String authHeader = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7).trim();
        }
        String path = exchange.getRequest().getURI().getPath();
        if (path != null && path.startsWith("/ws/")) {
            String queryToken = exchange.getRequest().getQueryParams().getFirst("token");
            if (queryToken != null && !queryToken.isBlank()) {
                return queryToken.trim();
            }
        }
        return null;
    }
}
