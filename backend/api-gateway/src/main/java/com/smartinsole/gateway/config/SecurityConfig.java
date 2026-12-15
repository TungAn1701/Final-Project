package com.smartinsole.gateway.config;

import com.smartinsole.gateway.security.JwtAuthenticationWebFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.SecurityWebFiltersOrder;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.header.ReferrerPolicyServerHttpHeadersWriter;
import org.springframework.security.web.server.header.XFrameOptionsServerHttpHeadersWriter;

@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    private final JwtAuthenticationWebFilter jwtFilter;

    public SecurityConfig(JwtAuthenticationWebFilter jwtFilter) {
        this.jwtFilter = jwtFilter;
    }

    @Bean
    public SecurityWebFilterChain springSecurityFilterChain(ServerHttpSecurity http) {
        return http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .formLogin(ServerHttpSecurity.FormLoginSpec::disable)
                .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
                .headers(headers -> headers
                        .frameOptions(frame -> frame.mode(XFrameOptionsServerHttpHeadersWriter.Mode.DENY))
                        .contentTypeOptions(org.springframework.security.config.Customizer.withDefaults())
                        .referrerPolicy(ref -> ref.policy(
                                ReferrerPolicyServerHttpHeadersWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN
                        ))
                )
                .authorizeExchange(exchanges -> exchanges
                        .pathMatchers(HttpMethod.OPTIONS).permitAll()
                        .pathMatchers("/api/v1/auth/**").permitAll()
                        // MoMo IPN webhook is cryptographically verified via HMAC-SHA256 inside payment-service
                        .pathMatchers(HttpMethod.POST, "/api/v1/payments/momo/ipn").permitAll()
                        .pathMatchers("/health", "/actuator/**").permitAll()
                        // Swagger UI & OpenAPI Docs paths
                        .pathMatchers(
                                "/v3/api-docs/**",
                                "/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/webjars/**"
                        ).permitAll()
                        // WebSocket stream requires valid JWT authentication (via Header or ?token= query param)
                        .pathMatchers("/ws/**").authenticated()
                        // RBAC enforcement on Customer & Patient endpoints
                        .pathMatchers(HttpMethod.DELETE, "/api/v1/customers/**", "/api/v1/patients/**")
                        .hasAnyRole("CLINICIAN", "ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/v1/customers", "/api/v1/customers/**", "/api/v1/patients", "/api/v1/patients/**")
                        .hasAnyRole("CLINICIAN", "TECHNICIAN", "ADMIN")
                        .pathMatchers(HttpMethod.PUT, "/api/v1/customers/**", "/api/v1/patients/**")
                        .hasAnyRole("CLINICIAN", "TECHNICIAN", "ADMIN")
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
                        .anyExchange().authenticated()
                )
                .addFilterAt(jwtFilter, SecurityWebFiltersOrder.AUTHENTICATION)
                .build();
    }
}
