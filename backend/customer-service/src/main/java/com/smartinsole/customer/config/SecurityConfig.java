package com.smartinsole.customer.config;

import jakarta.servlet.DispatcherType;
import com.smartinsole.customer.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtFilter) {
        this.jwtFilter = jwtFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Error dispatches keep their real status (400/500) instead of turning into 403
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(
                                "/health",
                                "/actuator/health",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).permitAll()
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        // Internal auth verification & registration endpoints are strictly restricted to API Gateway (X-Internal-Service-Key)
                        .requestMatchers("/api/v1/users/auth/**")
                        .hasRole("SERVICE")
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/customers/**", "/api/v1/patients/**")
                        .hasAnyRole("CLINICIAN", "ADMIN", "SERVICE")
                        .requestMatchers(HttpMethod.POST, "/api/v1/customers", "/api/v1/patients")
                        .hasAnyRole("CLINICIAN", "TECHNICIAN", "ADMIN", "SERVICE")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/customers/**", "/api/v1/patients/**")
                        .hasAnyRole("CLINICIAN", "TECHNICIAN", "CUSTOMER", "ADMIN", "SERVICE")
                        .requestMatchers(HttpMethod.GET, "/api/v1/customers", "/api/v1/patients", "/api/v1/sessions")
                        .hasAnyRole("CLINICIAN", "TECHNICIAN", "ADMIN", "SERVICE")
                        .requestMatchers("/api/v1/**").authenticated() // Require JWT or Internal Service Key
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }
}
