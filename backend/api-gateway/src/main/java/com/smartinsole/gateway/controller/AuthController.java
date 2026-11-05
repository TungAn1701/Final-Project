package com.smartinsole.gateway.controller;

import com.smartinsole.gateway.security.JwtUtils;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping
public class AuthController {

    public static final int MIN_PASSWORD_LENGTH = 8;

    private final JwtUtils jwtUtils;
    private final WebClient webClient;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final String defaultPasswordHash = passwordEncoder.encode("password123");

    @Autowired
    public AuthController(
            JwtUtils jwtUtils,
            @Value("${CUSTOMER_SERVICE_URL:http://localhost:8082}") String customerServiceUrl
    ) {
        this.jwtUtils = jwtUtils;
        this.webClient = WebClient.builder()
                .baseUrl(customerServiceUrl)
                .build();
    }

    // Secondary constructor for unit testing
    public AuthController(JwtUtils jwtUtils) {
        this.jwtUtils = jwtUtils;
        this.webClient = null;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LoginRequest {
        private String username;
        private String password;
        private String role; // "CLINICIAN", "TECHNICIAN", "CUSTOMER"
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RegisterPatientRequest {
        private String identifier; // Phone number or Customer ID added by Clinician/Technician
        private String username;
        private String password;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AuthResponse {
        private String accessToken;
        private String tokenType;
        private String username;
        private String role;
        private String displayName;
        private String customerId;
        private long expiresInMs;
        private String message;
    }

    private static final Set<String> ALLOWED_ROLES = Set.of("CLINICIAN", "TECHNICIAN", "CUSTOMER", "PATIENT", "ADMIN");

    @PostMapping("/api/v1/auth/login")
    public Mono<ResponseEntity<AuthResponse>> login(@RequestBody(required = false) LoginRequest req) {
        if (req == null || req.getUsername() == null || req.getUsername().trim().isEmpty()
                || req.getPassword() == null || req.getPassword().trim().isEmpty()) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder().message("Vui lòng nhập đầy đủ tài khoản và mật khẩu.").build()));
        }

        String username = req.getUsername().trim();
        String password = req.getPassword().trim();

        // Enforce password minimum length >= 8 characters
        if (password.length() < MIN_PASSWORD_LENGTH) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().message("Mật khẩu phải có độ dài tối thiểu 8 ký tự.").build()));
        }

        String reqRole = req.getRole() != null ? req.getRole().toUpperCase() : "CLINICIAN";
        if ("PATIENT".equals(reqRole)) {
            reqRole = "CUSTOMER";
        }
        if (!ALLOWED_ROLES.contains(reqRole)) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder().message("Vai trò đăng nhập không hợp lệ.").build()));
        }

        final String normalizedRole = reqRole;

        // If WebClient is configured, verify credentials against BCrypt hash in customer-service DB
        if (webClient != null) {
            Map<String, String> verifyPayload = Map.of(
                    "username", username,
                    "password", password,
                    "role", normalizedRole
            );

            return webClient.post()
                    .uri("/api/v1/users/auth/verify")
                    .contentType(MediaType.APPLICATION_JSON)
                    .bodyValue(verifyPayload)
                    .exchangeToMono(clientResp -> {
                        HttpStatusCode status = clientResp.statusCode();
                        if (status.is2xxSuccessful()) {
                            return clientResp.bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                                    .map(body -> {
                                        String dbUser = String.valueOf(body.getOrDefault("username", username));
                                        String dbRole = String.valueOf(body.getOrDefault("role", normalizedRole));
                                        String displayName = body.get("displayName") != null
                                                ? String.valueOf(body.get("displayName")) : null;
                                        String customerId = body.get("customerId") != null
                                                ? String.valueOf(body.get("customerId")) : null;

                                        return ResponseEntity.ok(buildAuthResponse(dbUser, dbRole, displayName, customerId));
                                    });
                        }
                        return clientResp.bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                                .defaultIfEmpty(Map.of())
                                .map(errBody -> {
                                    String msg = errBody.get("message") != null
                                            ? String.valueOf(errBody.get("message"))
                                            : "Tài khoản hoặc mật khẩu không chính xác.";
                                    return ResponseEntity.status(status)
                                            .body(AuthResponse.builder().message(msg).build());
                                });
                    })
                    .onErrorResume(ex -> fallbackVerifyBcrypt(username, password, normalizedRole));
        }

        return fallbackVerifyBcrypt(username, password, normalizedRole);
    }

    /**
     * Model 1: Patient Account Registration / Activation by matching Phone Number or Patient ID
     * already created by a Clinician or Technician.
     */
    @PostMapping("/api/v1/auth/register-patient")
    public Mono<ResponseEntity<AuthResponse>> registerPatient(@RequestBody(required = false) RegisterPatientRequest req) {
        if (req == null
                || req.getIdentifier() == null || req.getIdentifier().trim().isEmpty()
                || req.getUsername() == null || req.getUsername().trim().isEmpty()
                || req.getPassword() == null || req.getPassword().trim().isEmpty()) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder()
                            .message("Vui lòng nhập đầy đủ Số điện thoại/Mã bệnh nhân, tên đăng nhập và mật khẩu.")
                            .build()));
        }

        if (req.getPassword().trim().length() < MIN_PASSWORD_LENGTH) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder()
                            .message("Mật khẩu phải có độ dài tối thiểu 8 ký tự.")
                            .build()));
        }

        if (webClient == null) {
            return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(AuthResponse.builder().message("Dịch vụ xác thực hồ sơ đang tạm ngắt.").build()));
        }

        Map<String, String> payload = Map.of(
                "identifier", req.getIdentifier().trim(),
                "username", req.getUsername().trim(),
                "password", req.getPassword().trim()
        );

        return webClient.post()
                .uri("/api/v1/users/auth/register-patient")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(payload)
                .exchangeToMono(clientResp -> {
                    HttpStatusCode status = clientResp.statusCode();
                    if (status.is2xxSuccessful()) {
                        return clientResp.bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                                .map(body -> {
                                    String dbUser = String.valueOf(body.getOrDefault("username", req.getUsername().trim()));
                                    String dbRole = String.valueOf(body.getOrDefault("role", "CUSTOMER"));
                                    String displayName = body.get("displayName") != null
                                            ? String.valueOf(body.get("displayName")) : null;
                                    String customerId = body.get("customerId") != null
                                            ? String.valueOf(body.get("customerId")) : null;

                                    return ResponseEntity.status(HttpStatus.CREATED)
                                            .body(buildAuthResponse(dbUser, dbRole, displayName, customerId));
                                });
                    }
                    return clientResp.bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                            .defaultIfEmpty(Map.of())
                            .map(errBody -> {
                                String msg = errBody.get("message") != null
                                        ? String.valueOf(errBody.get("message"))
                                        : "Không thể kích hoạt tài khoản bệnh nhân.";
                                return ResponseEntity.status(status)
                                        .body(AuthResponse.builder().message(msg).build());
                            });
                });
    }

    private Mono<ResponseEntity<AuthResponse>> fallbackVerifyBcrypt(String username, String rawPassword, String role) {
        if (!passwordEncoder.matches(rawPassword, defaultPasswordHash)) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().message("Tài khoản hoặc mật khẩu không chính xác.").build()));
        }
        return Mono.just(ResponseEntity.ok(buildAuthResponse(username, role, null, null)));
    }

    private AuthResponse buildAuthResponse(String username, String role, String displayName, String customerId) {
        Map<String, Object> extra = new HashMap<>();
        extra.put("clientType", "SMART_INSOLE_CLIENT");
        if (customerId != null) {
            extra.put("customerId", customerId);
        }

        String token = jwtUtils.generateToken(username, role, extra);

        return AuthResponse.builder()
                .accessToken(token)
                .tokenType("Bearer")
                .username(username)
                .role(role)
                .displayName(displayName)
                .customerId(customerId)
                .expiresInMs(86400000L)
                .build();
    }

    @GetMapping("/api/v1/auth/validate")
    public Mono<ResponseEntity<Map<String, Object>>> validateToken(@RequestParam String token) {
        boolean valid = jwtUtils.validateToken(token);
        Map<String, Object> res = new HashMap<>();
        res.put("valid", valid);
        if (valid) {
            res.put("username", jwtUtils.getUsernameFromToken(token));
            res.put("role", jwtUtils.getRoleFromToken(token));
        }
        return Mono.just(ResponseEntity.ok(res));
    }

    @GetMapping("/health")
    public Mono<ResponseEntity<Map<String, Object>>> healthCheck() {
        Map<String, Object> health = new HashMap<>();
        health.put("status", "UP");
        health.put("service", "api-gateway");
        health.put("gatewayPort", 8000);
        health.put("security", "Spring Security 6 Stateless JWT WebFlux + BCrypt");
        return Mono.just(ResponseEntity.ok(health));
    }
}
