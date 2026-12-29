package com.smartinsole.gateway.config;

import com.smartinsole.gateway.security.GlobalRateLimitWebFilter;
import com.smartinsole.gateway.security.JwtAuthenticationWebFilter;
import com.smartinsole.gateway.security.RedisTokenBlacklistService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.SecurityWebFiltersOrder;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.authentication.HttpStatusServerEntryPoint;
import org.springframework.security.web.server.header.ReferrerPolicyServerHttpHeadersWriter;
import org.springframework.security.web.server.header.XFrameOptionsServerHttpHeadersWriter;

@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    private final JwtAuthenticationWebFilter jwtFilter;
    private final RedisTokenBlacklistService rateLimitService;

    @Value("${swagger.enabled:true}")
    private boolean swaggerEnabled = true;

    @Value("${rate-limit.trust-proxy:true}")
    private boolean trustProxy = true;

    @Autowired
    public SecurityConfig(
            JwtAuthenticationWebFilter jwtFilter,
            @Autowired(required = false) RedisTokenBlacklistService rateLimitService
    ) {
        this.jwtFilter = jwtFilter;
        this.rateLimitService = rateLimitService;
    }

    public SecurityConfig(JwtAuthenticationWebFilter jwtFilter) {
        this(jwtFilter, null);
    }

    @Bean
    public SecurityWebFilterChain springSecurityFilterChain(ServerHttpSecurity http) {
        ServerHttpSecurity configured = http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .formLogin(ServerHttpSecurity.FormLoginSpec::disable)
                .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
                // Plain 401 without "WWW-Authenticate: Basic", which would open the browser's own sign-in dialog
                .exceptionHandling(errors -> errors.authenticationEntryPoint(
                        new HttpStatusServerEntryPoint(HttpStatus.UNAUTHORIZED)
                ))
                .headers(headers -> headers
                        .frameOptions(frame -> frame.mode(XFrameOptionsServerHttpHeadersWriter.Mode.DENY))
                        .contentTypeOptions(org.springframework.security.config.Customizer.withDefaults())
                        .referrerPolicy(ref -> ref.policy(
                                ReferrerPolicyServerHttpHeadersWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN
                        ))
                )
                .authorizeExchange(exchanges -> {
                    exchanges
                            .pathMatchers(HttpMethod.OPTIONS).permitAll()
                            .pathMatchers("/api/v1/auth/**").permitAll()
                            // MoMo IPN webhook is cryptographically verified via HMAC-SHA256 inside payment-service
                            .pathMatchers(HttpMethod.POST, "/api/v1/payments/momo/ipn").permitAll()
                            // Stripe webhook is verified via the Stripe-Signature header inside payment-service
                            .pathMatchers(HttpMethod.POST, "/api/v1/payments/stripe/webhook").permitAll()
                            .pathMatchers("/health", "/actuator/health").permitAll()
                            .pathMatchers("/actuator/**").hasRole("ADMIN");
                    // Swagger UI & OpenAPI Docs paths (togglable via SWAGGER_ENABLED env)
                    if (swaggerEnabled) {
                        exchanges.pathMatchers(
                                "/v3/api-docs/**",
                                "/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/webjars/**"
                        ).permitAll();
                    } else {
                        exchanges.pathMatchers(
                                "/v3/api-docs/**",
                                "/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/webjars/**"
                        ).hasRole("ADMIN");
                    }
                    exchanges
                            // WebSocket stream requires valid JWT authentication (via Header or ?token= query param)
                            .pathMatchers("/ws/**").authenticated()
                            // RBAC enforcement on Customer & Patient endpoints
                            .pathMatchers(HttpMethod.DELETE, "/api/v1/customers/**", "/api/v1/patients/**")
                            .hasAnyRole("CLINICIAN", "ADMIN")
                            .pathMatchers(HttpMethod.POST, "/api/v1/customers", "/api/v1/customers/**", "/api/v1/patients", "/api/v1/patients/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "ADMIN")
                            // CUSTOMER may update own profile (IDOR enforced in customer-service)
                            .pathMatchers(HttpMethod.PUT, "/api/v1/customers/**", "/api/v1/patients/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            .pathMatchers(HttpMethod.GET, "/api/v1/customers", "/api/v1/patients", "/api/v1/sessions")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "ADMIN")
                            .pathMatchers(HttpMethod.GET, "/api/v1/customers/**", "/api/v1/patients/**", "/api/v1/sessions/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            .pathMatchers(HttpMethod.POST, "/api/v1/sessions", "/api/v1/sessions/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            .pathMatchers(HttpMethod.PUT, "/api/v1/sessions/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            .pathMatchers("/api/v1/ingest/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            // Payment, Orders & Scan Credit Wallet routes (IDOR enforced in payment-service)
                            .pathMatchers("/api/v1/orders/**", "/api/v1/payments/**", "/api/v1/wallet/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            // AI Inference Service (Strategy 1-3-1-1)
                            .pathMatchers("/api/v1/ai/**")
                            .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN")
                            .anyExchange().authenticated();
                })
                .addFilterAt(jwtFilter, SecurityWebFiltersOrder.AUTHENTICATION);

        if (rateLimitService != null) {
            configured = configured.addFilterAfter(
                    new GlobalRateLimitWebFilter(rateLimitService, trustProxy),
                    SecurityWebFiltersOrder.AUTHENTICATION
            );
        }
        return configured.build();
    }
}
