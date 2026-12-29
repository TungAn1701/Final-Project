package com.smartinsole.gateway.security;

import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Global API Rate Limiter WebFilter for sensitive Gateway routes (Orders, Payments, Ingestion, Customers/Sessions).
 * Emits standard X-RateLimit-Limit, X-RateLimit-Remaining, and Retry-After headers.
 * Registered exclusively inside SecurityConfig after AUTHENTICATION to run once per request with resolved Principal.
 */
public class GlobalRateLimitWebFilter implements WebFilter {

    private static final Duration WINDOW = Duration.ofMinutes(1);
    private static final int PAYMENT_LIMIT_PER_MIN = 30;
    private static final int GENERAL_API_LIMIT_PER_MIN = 120;

    private final RedisTokenBlacklistService rateLimitService;
    private final boolean trustProxy;

    public GlobalRateLimitWebFilter(RedisTokenBlacklistService rateLimitService) {
        this(rateLimitService, true);
    }

    public GlobalRateLimitWebFilter(RedisTokenBlacklistService rateLimitService, boolean trustProxy) {
        this.rateLimitService = rateLimitService;
        this.trustProxy = trustProxy;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        if (rateLimitService == null || HttpMethod.OPTIONS.equals(exchange.getRequest().getMethod())) {
            return chain.filter(exchange);
        }

        String path = exchange.getRequest().getURI().getPath();
        if (path == null || !path.startsWith("/api/v1/") || path.startsWith("/api/v1/auth/")) {
            // /api/v1/auth/** applies its own dual-tier stricter rate limiter in AuthController
            return chain.filter(exchange);
        }

        final String bucket;
        final int limit;
        if (path.startsWith("/api/v1/orders") || path.startsWith("/api/v1/payments") || path.startsWith("/api/v1/wallet")) {
            bucket = "api:payment";
            limit = PAYMENT_LIMIT_PER_MIN;
        } else if (path.startsWith("/api/v1/ingest")) {
            bucket = "api:ingest";
            limit = GENERAL_API_LIMIT_PER_MIN;
        } else {
            bucket = "api:general";
            limit = GENERAL_API_LIMIT_PER_MIN;
        }

        String clientIp = ClientIpResolver.resolveClientIp(exchange.getRequest(), trustProxy);

        return ReactiveSecurityContextHolder.getContext()
                .map(ctx -> ctx.getAuthentication() != null && ctx.getAuthentication().getName() != null
                        ? "user:" + ctx.getAuthentication().getName()
                        : "ip:" + clientIp)
                .defaultIfEmpty("ip:" + clientIp)
                .flatMap(subject -> {
                    String key = bucket + ":" + subject;
                    return rateLimitService.evaluateRateLimit(key, limit, WINDOW)
                            .flatMap(result -> {
                                exchange.getResponse().getHeaders().set("X-RateLimit-Limit", String.valueOf(result.limit()));
                                exchange.getResponse().getHeaders().set("X-RateLimit-Remaining", String.valueOf(result.remaining()));
                                if (!result.allowed()) {
                                    exchange.getResponse().setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
                                    exchange.getResponse().getHeaders().set("Retry-After", String.valueOf(result.retryAfterSeconds()));
                                    exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);
                                    String json = "{\"message\":\"Quá nhiều yêu cầu API. Vui lòng thử lại sau.\",\"retryAfterSeconds\":"
                                            + result.retryAfterSeconds() + "}";
                                    DataBuffer buf = exchange.getResponse().bufferFactory()
                                            .wrap(json.getBytes(StandardCharsets.UTF_8));
                                    return exchange.getResponse().writeWith(Mono.just(buf));
                                }
                                return chain.filter(exchange);
                            });
                });
    }
}
