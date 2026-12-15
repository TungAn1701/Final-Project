package com.smartinsole.gateway.controller;

import com.smartinsole.gateway.security.JwtUtils;
import com.smartinsole.gateway.security.RedisTokenBlacklistService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock
    private JwtUtils jwtUtils;

    private AuthController authController;

    @BeforeEach
    void setUp() {
        authController = new AuthController(jwtUtils);
    }

    @Test
    @DisplayName("Login succeeds with valid clinician credentials")
    void testLoginSuccess() {
        when(jwtUtils.generateToken(eq("dr_nguyen"), eq("CLINICIAN"), anyMap()))
                .thenReturn("mock-jwt-token-123");

        AuthController.LoginRequest req = new AuthController.LoginRequest("dr_nguyen", "password123", "CLINICIAN");
        Mono<ResponseEntity<AuthController.AuthResponse>> result = authController.login(req);

        ResponseEntity<AuthController.AuthResponse> resp = result.block();
        assertNotNull(resp);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertNotNull(resp.getBody());
        assertEquals("mock-jwt-token-123", resp.getBody().getAccessToken());
        assertEquals("Bearer", resp.getBody().getTokenType());
        assertEquals("dr_nguyen", resp.getBody().getUsername());
        assertEquals("CLINICIAN", resp.getBody().getRole());
    }

    @Test
    @DisplayName("Login succeeds for PATIENT and normalizes to CUSTOMER")
    void testLoginPatientRoleNormalization() {
        when(jwtUtils.generateToken(eq("patient_le"), eq("CUSTOMER"), anyMap()))
                .thenReturn("mock-patient-token");

        AuthController.LoginRequest req = new AuthController.LoginRequest("patient_le", "password123", "PATIENT");
        ResponseEntity<AuthController.AuthResponse> resp = authController.login(req).block();

        assertNotNull(resp);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("CUSTOMER", resp.getBody().getRole());
    }

    @Test
    @DisplayName("Login rejected when username or password empty or shorter than 8 characters")
    void testLoginValidationFailures() {
        // Null request
        assertEquals(HttpStatus.BAD_REQUEST, authController.login(null).block().getStatusCode());

        // Empty username
        AuthController.LoginRequest emptyUser = new AuthController.LoginRequest("", "password123", "CLINICIAN");
        assertEquals(HttpStatus.BAD_REQUEST, authController.login(emptyUser).block().getStatusCode());

        // Empty password
        AuthController.LoginRequest emptyPass = new AuthController.LoginRequest("dr_nguyen", "", "CLINICIAN");
        assertEquals(HttpStatus.BAD_REQUEST, authController.login(emptyPass).block().getStatusCode());

        // Short password (< 8 chars)
        AuthController.LoginRequest shortPass = new AuthController.LoginRequest("dr_nguyen", "1234567", "CLINICIAN");
        assertEquals(HttpStatus.UNAUTHORIZED, authController.login(shortPass).block().getStatusCode());

        // Invalid role
        AuthController.LoginRequest invalidRole = new AuthController.LoginRequest("dr_nguyen", "password123", "HACKER");
        assertEquals(HttpStatus.BAD_REQUEST, authController.login(invalidRole).block().getStatusCode());
    }

    @Test
    @DisplayName("Validate token endpoint works correctly")
    void testValidateTokenEndpoint() {
        when(jwtUtils.validateToken("valid-token")).thenReturn(true);
        when(jwtUtils.getUsernameFromToken("valid-token")).thenReturn("dr_nguyen");
        when(jwtUtils.getRoleFromToken("valid-token")).thenReturn("CLINICIAN");

        ResponseEntity<Map<String, Object>> validResp = authController.validateToken("valid-token").block();
        assertNotNull(validResp);
        assertEquals(true, validResp.getBody().get("valid"));
        assertEquals("dr_nguyen", validResp.getBody().get("username"));
        assertEquals("CLINICIAN", validResp.getBody().get("role"));

        when(jwtUtils.validateToken("bad-token")).thenReturn(false);
        ResponseEntity<Map<String, Object>> invalidResp = authController.validateToken("bad-token").block();
        assertNotNull(invalidResp);
        assertEquals(false, invalidResp.getBody().get("valid"));
        assertNull(invalidResp.getBody().get("username"));
    }

    @Test
    @DisplayName("Health check endpoint returns UP")
    void testHealthCheck() {
        ResponseEntity<Map<String, Object>> resp = authController.healthCheck().block();
        assertNotNull(resp);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("UP", resp.getBody().get("status"));
        assertEquals("api-gateway", resp.getBody().get("service"));
    }

    @Test
    @DisplayName("Logout revokes JWT token in Redis blacklist and validate detects revoked token")
    void testLogoutAndRevokedTokenValidation() {
        RedisTokenBlacklistService blacklistService = mock(RedisTokenBlacklistService.class);
        AuthController controllerWithRedis = new AuthController(jwtUtils, blacklistService);

        when(jwtUtils.validateToken("active-jwt")).thenReturn(true);
        when(jwtUtils.getRemainingValidityMs("active-jwt")).thenReturn(3600000L);
        when(blacklistService.blacklistToken("active-jwt", 3600000L)).thenReturn(Mono.just(true));

        ResponseEntity<Map<String, Object>> logoutResp = controllerWithRedis.logout("Bearer active-jwt").block();
        assertNotNull(logoutResp);
        assertEquals(HttpStatus.OK, logoutResp.getStatusCode());
        assertEquals(true, logoutResp.getBody().get("revoked"));

        // Validate revoked token -> returns valid=false, revoked=true
        when(blacklistService.isBlacklisted("active-jwt")).thenReturn(Mono.just(true));
        ResponseEntity<Map<String, Object>> valResp = controllerWithRedis.validateToken("active-jwt").block();
        assertNotNull(valResp);
        assertEquals(false, valResp.getBody().get("valid"));
        assertEquals(true, valResp.getBody().get("revoked"));
    }

    @Test
    @DisplayName("Login rate limiter returns 429 TOO_MANY_REQUESTS when limit exceeded")
    void testLoginRateLimited() {
        RedisTokenBlacklistService blacklistService = mock(RedisTokenBlacklistService.class);
        AuthController controllerWithRedis = new AuthController(jwtUtils, blacklistService);

        when(blacklistService.checkRateLimit(eq("login:dr_spam"), anyInt(), any(Duration.class)))
                .thenReturn(Mono.just(false));

        AuthController.LoginRequest req = new AuthController.LoginRequest("dr_spam", "password123", "CLINICIAN");
        ResponseEntity<AuthController.AuthResponse> resp = controllerWithRedis.login(req).block();

        assertNotNull(resp);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, resp.getStatusCode());
    }

    @Test
    @DisplayName("Fallback auth blocks unknown username and blocks role privilege escalation")
    void testFallbackBlocksPrivilegeEscalation() {
        // Unknown user with default password -> 401 UNAUTHORIZED
        AuthController.LoginRequest unknownUser = new AuthController.LoginRequest("attacker_user", "password123", "CLINICIAN");
        ResponseEntity<AuthController.AuthResponse> respUnknown = authController.login(unknownUser).block();
        assertNotNull(respUnknown);
        assertEquals(HttpStatus.UNAUTHORIZED, respUnknown.getStatusCode());

        // Known patient trying to escalate to CLINICIAN -> 403 FORBIDDEN
        AuthController.LoginRequest escalateReq = new AuthController.LoginRequest("patient_le", "password123", "CLINICIAN");
        ResponseEntity<AuthController.AuthResponse> respEscalate = authController.login(escalateReq).block();
        assertNotNull(respEscalate);
        assertEquals(HttpStatus.FORBIDDEN, respEscalate.getStatusCode());
    }

    @Test
    @DisplayName("Unified login without role selection automatically resolves ADMIN and CUSTOMER roles")
    void testUnifiedLoginWithoutRoleSelection() {
        when(jwtUtils.generateToken(eq("admin"), eq("ADMIN"), anyMap()))
                .thenReturn("mock-admin-token");
        when(jwtUtils.generateToken(eq("patient_le"), eq("CUSTOMER"), anyMap()))
                .thenReturn("mock-customer-token");

        // Admin login with empty role -> resolves to ADMIN
        AuthController.LoginRequest adminReq = new AuthController.LoginRequest("admin", "password123", null);
        ResponseEntity<AuthController.AuthResponse> adminResp = authController.login(adminReq).block();
        assertNotNull(adminResp);
        assertEquals(HttpStatus.OK, adminResp.getStatusCode());
        assertEquals("ADMIN", adminResp.getBody().getRole());

        // Customer login with empty role -> resolves to CUSTOMER
        AuthController.LoginRequest custReq = new AuthController.LoginRequest("patient_le", "password123", "");
        ResponseEntity<AuthController.AuthResponse> custResp = authController.login(custReq).block();
        assertNotNull(custResp);
        assertEquals(HttpStatus.OK, custResp.getStatusCode());
        assertEquals("CUSTOMER", custResp.getBody().getRole());
        assertEquals("CUST-8801", custResp.getBody().getCustomerId());
    }

    @Test
    @DisplayName("Self-registration enforces strong password policy and rejects missing fields")
    void testRegisterValidationAndStrongPassword() {
        assertEquals(HttpStatus.BAD_REQUEST, authController.register(null).block().getStatusCode());

        // Weak password (no uppercase) -> 400 BAD_REQUEST
        AuthController.RegisterRequest weakPwd = AuthController.RegisterRequest.builder()
                .fullName("Nguyễn Minh Quân")
                .username("minhquan99")
                .contact("0912345678")
                .password("password123")
                .build();
        assertEquals(HttpStatus.BAD_REQUEST, authController.register(weakPwd).block().getStatusCode());

        assertTrue(AuthController.isStrongPassword("SoleSense2026"));
        assertFalse(AuthController.isStrongPassword("weakpass"));
        assertFalse(AuthController.isStrongPassword("Ab1"));
    }

    @Test
    @DisplayName("Self-registration rate limiter returns 429 TOO_MANY_REQUESTS when exceeded")
    void testRegisterRateLimited() {
        RedisTokenBlacklistService blacklistService = mock(RedisTokenBlacklistService.class);
        AuthController controllerWithRedis = new AuthController(jwtUtils, blacklistService);

        when(blacklistService.checkRateLimit(eq("register:spammer01"), anyInt(), any(Duration.class)))
                .thenReturn(Mono.just(false));

        AuthController.RegisterRequest req = AuthController.RegisterRequest.builder()
                .fullName("Spam User")
                .username("spammer01")
                .contact("0912345678")
                .password("StrongPass123")
                .build();
        ResponseEntity<AuthController.AuthResponse> resp = controllerWithRedis.register(req).block();

        assertNotNull(resp);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, resp.getStatusCode());
    }
}
