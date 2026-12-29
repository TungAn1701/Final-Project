package com.smartinsole.gateway.controller;

import com.smartinsole.gateway.security.ClientIpResolver;
import com.smartinsole.gateway.security.JwtUtils;
import com.smartinsole.gateway.security.RedisTokenBlacklistService;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping
public class AuthController {

    public static final int MIN_PASSWORD_LENGTH = 8;
    public static final int MAX_LOGIN_ATTEMPTS_PER_MINUTE = 15;
    public static final int MAX_LOGIN_IP_ATTEMPTS_PER_MINUTE = 30;
    /** Counted per account whatever the source IP, so changing IP does not give unlimited guesses. */
    public static final int MAX_LOGIN_ACCOUNT_ATTEMPTS_PER_MINUTE = 30;
    public static final int MAX_REGISTER_ATTEMPTS_PER_MINUTE = 10;
    public static final int MAX_REGISTER_IP_ATTEMPTS_PER_MINUTE = 15;

    private static final Map<String, String> FALLBACK_USER_ROLES = Map.of(
            "admin", "ADMIN",
            "dr_nguyen", "CLINICIAN",
            "tech_tran", "TECHNICIAN",
            "patient_le", "CUSTOMER",
            "customer", "CUSTOMER"
    );

    private static final Map<String, String> FALLBACK_USER_CUSTOMER_IDS = Map.of(
            "patient_le", "CUST-8801",
            "customer", "CUST-8801"
    );

    private final JwtUtils jwtUtils;
    private final WebClient webClient;
    private final RedisTokenBlacklistService blacklistService;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final String defaultPasswordHash = passwordEncoder.encode("password123");

    @Value("${auth.fallback.enabled:false}")
    private boolean fallbackEnabled = false;

    @Value("${internal.service.key}")
    private String internalServiceKey;

    @Value("${rate-limit.trust-proxy:true}")
    private boolean trustProxy = true;

    @Autowired
    public AuthController(
            JwtUtils jwtUtils,
            @Value("${CUSTOMER_SERVICE_URL:http://localhost:8082}") String customerServiceUrl,
            @Autowired(required = false) RedisTokenBlacklistService blacklistService
    ) {
        this.jwtUtils = jwtUtils;
        this.webClient = WebClient.builder()
                .baseUrl(customerServiceUrl)
                .build();
        this.blacklistService = blacklistService;
    }

    // Secondary constructors for unit testing
    public AuthController(JwtUtils jwtUtils) {
        this.jwtUtils = jwtUtils;
        this.webClient = null;
        this.blacklistService = null;
    }

    public AuthController(JwtUtils jwtUtils, RedisTokenBlacklistService blacklistService) {
        this.jwtUtils = jwtUtils;
        this.webClient = null;
        this.blacklistService = blacklistService;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LoginRequest {
        private String username;
        private String password;
        private String role; // "ADMIN", "CLINICIAN", "TECHNICIAN", "CUSTOMER"
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RegisterRequest {
        private String fullName;
        private String username;
        private String contact; // 10-digit VN phone number or Email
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

    private static final Set<String> ALLOWED_ROLES = Set.of("ADMIN", "CLINICIAN", "TECHNICIAN", "CUSTOMER", "PATIENT");

    public Mono<ResponseEntity<AuthResponse>> login(LoginRequest req) {
        return login(req, null);
    }

    @PostMapping("/api/v1/auth/login")
    public Mono<ResponseEntity<AuthResponse>> login(
            @RequestBody(required = false) LoginRequest req,
            ServerHttpRequest httpRequest
    ) {
        if (req == null || req.getUsername() == null || req.getUsername().trim().isEmpty()
                || req.getPassword() == null || req.getPassword().trim().isEmpty()) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder().message("Vui lòng nhập đầy đủ tài khoản và mật khẩu.").build()));
        }

        String username = req.getUsername().trim();
        String password = req.getPassword();

        if (password.length() < MIN_PASSWORD_LENGTH) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().message("Mật khẩu phải có độ dài tối thiểu 8 ký tự.").build()));
        }

        String reqRole = req.getRole() != null ? req.getRole().trim().toUpperCase() : "";
        if ("PATIENT".equals(reqRole)) {
            reqRole = "CUSTOMER";
        }
        if (!reqRole.isEmpty() && !ALLOWED_ROLES.contains(reqRole)) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder().message("Vai trò đăng nhập không hợp lệ.").build()));
        }

        final String normalizedRole = reqRole;
        final String rateLimitKey = buildRateLimitKey("login", username, httpRequest);
        final String accountRateLimitKey = "login-account:" + username.toLowerCase(java.util.Locale.ROOT);
        final String ipRateLimitKey = buildIpRateLimitKey("login", httpRequest);

        Mono<Boolean> rateLimitMono = checkDualRateLimit(
                ipRateLimitKey, MAX_LOGIN_IP_ATTEMPTS_PER_MINUTE,
                rateLimitKey, MAX_LOGIN_ATTEMPTS_PER_MINUTE
        ).flatMap(allowed -> Boolean.FALSE.equals(allowed) || blacklistService == null
                ? Mono.just(allowed)
                : blacklistService.checkRateLimit(accountRateLimitKey, MAX_LOGIN_ACCOUNT_ATTEMPTS_PER_MINUTE, Duration.ofMinutes(1)));

        return rateLimitMono.flatMap(allowed -> {
            if (Boolean.FALSE.equals(allowed)) {
                return Mono.just(ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                        .header("Retry-After", "60")
                        .body(AuthResponse.builder()
                                .message("Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau 1 phút.")
                                .build()));
            }

            if (webClient != null) {
                Map<String, String> verifyPayload = Map.of(
                        "username", username,
                        "password", password,
                        "role", normalizedRole
                );

                return webClient.post()
                        .uri("/api/v1/users/auth/verify")
                        .header("X-Internal-Service-Key", internalServiceKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .bodyValue(verifyPayload)
                        .exchangeToMono(clientResp -> {
                            HttpStatusCode status = clientResp.statusCode();
                            if (status.is2xxSuccessful()) {
                                Mono<Boolean> resetMono = blacklistService != null
                                        ? blacklistService.resetRateLimit(rateLimitKey)
                                                .then(blacklistService.resetRateLimit(accountRateLimitKey))
                                        : Mono.just(true);
                                return resetMono.then(
                                        clientResp.bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                                                .map(body -> {
                                                    String dbUser = String.valueOf(body.getOrDefault("username", username));
                                                    String dbRole = String.valueOf(body.getOrDefault("role", normalizedRole));
                                                    String displayName = body.get("displayName") != null
                                                            ? String.valueOf(body.get("displayName")) : null;
                                                    String customerId = body.get("customerId") != null
                                                            ? String.valueOf(body.get("customerId")) : null;

                                                    return ResponseEntity.ok(buildAuthResponse(dbUser, dbRole, displayName, customerId));
                                                })
                                );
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
                        .onErrorResume(ex -> {
                            if (fallbackEnabled) {
                                return fallbackVerifyBcrypt(username, password, normalizedRole, rateLimitKey);
                            }
                            return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                                    .body(AuthResponse.builder()
                                            .message("Dịch vụ xác thực đang tạm thời gián đoạn. Vui lòng thử lại sau.")
                                            .build()));
                        });
            }

            return fallbackVerifyBcrypt(username, password, normalizedRole, rateLimitKey);
        });
    }

    public Mono<ResponseEntity<AuthResponse>> register(RegisterRequest req) {
        return register(req, null);
    }

    /**
     * Standard self-service customer account registration with strong password enforcement and Redis rate limiting.
     */
    @PostMapping("/api/v1/auth/register")
    public Mono<ResponseEntity<AuthResponse>> register(
            @RequestBody(required = false) RegisterRequest req,
            ServerHttpRequest httpRequest
    ) {
        if (req == null
                || isBlank(req.getFullName())
                || isBlank(req.getUsername())
                || isBlank(req.getContact())
                || isBlank(req.getPassword())) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder()
                            .message("Vui lòng nhập đầy đủ Họ tên, Tên đăng nhập, Số điện thoại/Email và Mật khẩu.")
                            .build()));
        }

        if (!isStrongPassword(req.getPassword())) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(AuthResponse.builder()
                            .message("Mật khẩu phải dài tối thiểu 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.")
                            .build()));
        }

        final String rateLimitKey = buildRateLimitKey("register", req.getUsername().trim(), httpRequest);
        final String ipRateLimitKey = buildIpRateLimitKey("register", httpRequest);
        Mono<Boolean> rateLimitMono = checkDualRateLimit(
                ipRateLimitKey, MAX_REGISTER_IP_ATTEMPTS_PER_MINUTE,
                rateLimitKey, MAX_REGISTER_ATTEMPTS_PER_MINUTE
        );

        return rateLimitMono.flatMap(allowed -> {
            if (Boolean.FALSE.equals(allowed)) {
                return Mono.just(ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                        .header("Retry-After", "60")
                        .body(AuthResponse.builder()
                                .message("Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau 1 phút.")
                                .build()));
            }

            if (webClient == null) {
                return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(AuthResponse.builder().message("Dịch vụ đăng ký tài khoản đang tạm ngắt.").build()));
            }

            Map<String, String> payload = Map.of(
                    "fullName", req.getFullName().trim(),
                    "username", req.getUsername().trim(),
                    "contact", req.getContact().trim(),
                    "password", req.getPassword()
            );

            return webClient.post()
                    .uri("/api/v1/users/auth/register")
                    .header("X-Internal-Service-Key", internalServiceKey)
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
                                                ? String.valueOf(body.get("displayName")) : req.getFullName().trim();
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
                                            : "Không thể đăng ký tài khoản khách hàng.";
                                    return ResponseEntity.status(status)
                                            .body(AuthResponse.builder().message(msg).build());
                                });
                    })
                    .onErrorResume(ex -> Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                            .body(AuthResponse.builder()
                                    .message("Dịch vụ đăng ký đang tạm thời gián đoạn. Vui lòng thử lại sau.")
                                    .build())));
        });
    }

    public static boolean isStrongPassword(String password) {
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            return false;
        }
        boolean hasUpper = false;
        boolean hasLower = false;
        boolean hasDigit = false;
        for (char c : password.toCharArray()) {
            if (Character.isUpperCase(c)) hasUpper = true;
            else if (Character.isLowerCase(c)) hasLower = true;
            else if (Character.isDigit(c)) hasDigit = true;
        }
        return hasUpper && hasLower && hasDigit;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private Mono<Boolean> checkDualRateLimit(String ipKey, int ipLimit, String accountKey, int accountLimit) {
        if (blacklistService == null) {
            return Mono.just(true);
        }
        Mono<Boolean> accountCheck = blacklistService.checkRateLimit(accountKey, accountLimit, Duration.ofMinutes(1));
        if (ipKey == null) {
            return accountCheck;
        }
        return blacklistService.checkRateLimit(ipKey, ipLimit, Duration.ofMinutes(1))
                .flatMap(ipAllowed -> Boolean.FALSE.equals(ipAllowed) ? Mono.just(false) : accountCheck);
    }

    private String buildIpRateLimitKey(String action, ServerHttpRequest httpRequest) {
        if (httpRequest == null) {
            return null;
        }
        String clientIp = ClientIpResolver.resolveClientIp(httpRequest, trustProxy);
        return action + "-ip:" + clientIp;
    }

    private String buildRateLimitKey(String action, String subject, ServerHttpRequest httpRequest) {
        if (httpRequest != null) {
            String clientIp = ClientIpResolver.resolveClientIp(httpRequest, trustProxy);
            return action + ":" + clientIp + ":" + subject;
        }
        return action + ":" + subject;
    }

    private Mono<ResponseEntity<AuthResponse>> fallbackVerifyBcrypt(
            String username,
            String rawPassword,
            String role,
            String rateLimitKey
    ) {
        String assignedRole = FALLBACK_USER_ROLES.get(username.toLowerCase());
        if (assignedRole == null || !passwordEncoder.matches(rawPassword, defaultPasswordHash)) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().message("Tài khoản hoặc mật khẩu không chính xác.").build()));
        }
        if (role != null && !role.isBlank() && !assignedRole.equalsIgnoreCase(role)) {
            return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(AuthResponse.builder().message("Tài khoản này không thuộc vai trò đã chọn.").build()));
        }
        String customerId = FALLBACK_USER_CUSTOMER_IDS.get(username.toLowerCase());
        Mono<Boolean> resetMono = blacklistService != null
                ? blacklistService.resetRateLimit(rateLimitKey)
                : Mono.just(true);
        return resetMono.thenReturn(ResponseEntity.ok(buildAuthResponse(username, assignedRole, null, customerId)));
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

    @PostMapping("/api/v1/auth/logout")
    public Mono<ResponseEntity<Map<String, Object>>> logout(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("revoked", false, "message", "Missing Bearer token")));
        }

        String token = authHeader.substring(7).trim();
        if (!jwtUtils.validateToken(token)) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("revoked", false, "message", "Invalid or expired token")));
        }

        long ttlMs = jwtUtils.getRemainingValidityMs(token);
        if (blacklistService == null) {
            return Mono.just(ResponseEntity.ok(Map.of("revoked", true, "mode", "stateless")));
        }

        return blacklistService.blacklistToken(token, ttlMs)
                .map(revoked -> ResponseEntity.ok(Map.of(
                        "revoked", revoked,
                        "ttlMs", ttlMs
                )));
    }

    @GetMapping("/api/v1/auth/validate")
    public Mono<ResponseEntity<Map<String, Object>>> validateToken(@RequestParam String token) {
        boolean valid = jwtUtils.validateToken(token);
        if (!valid) {
            Map<String, Object> res = new HashMap<>();
            res.put("valid", false);
            return Mono.just(ResponseEntity.ok(res));
        }

        Mono<Boolean> blacklistedMono = blacklistService != null
                ? blacklistService.isBlacklisted(token)
                : Mono.just(false);

        return blacklistedMono.map(isBlacklisted -> {
            Map<String, Object> res = new HashMap<>();
            if (Boolean.TRUE.equals(isBlacklisted)) {
                res.put("valid", false);
                res.put("revoked", true);
                return ResponseEntity.ok(res);
            }
            res.put("valid", true);
            res.put("username", jwtUtils.getUsernameFromToken(token));
            res.put("role", jwtUtils.getRoleFromToken(token));
            return ResponseEntity.ok(res);
        });
    }

    @GetMapping("/health")
    public Mono<ResponseEntity<Map<String, Object>>> healthCheck() {
        Map<String, Object> health = new HashMap<>();
        health.put("status", "UP");
        health.put("service", "api-gateway");
        health.put("gatewayPort", 8000);
        health.put("security", "Spring Security 6 Stateless JWT WebFlux + BCrypt + Redis Blacklist & Rate Limit");
        return Mono.just(ResponseEntity.ok(health));
    }
}
