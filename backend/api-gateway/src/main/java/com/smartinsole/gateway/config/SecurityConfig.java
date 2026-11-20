package com.smartinsole.gateway.config;

import com.smartinsole.gateway.security.JwtAuthenticationWebFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.SecurityWebFiltersOrder;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.web.server.SecurityWebFilterChain;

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
                .authorizeExchange(exchanges -> exchanges
                        .pathMatchers(HttpMethod.OPTIONS).permitAll()
                        .pathMatchers("/api/v1/auth/**").permitAll()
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
                        .anyExchange().authenticated()
                )
                .addFilterAt(jwtFilter, SecurityWebFiltersOrder.AUTHENTICATION)
                .build();
    }
}
