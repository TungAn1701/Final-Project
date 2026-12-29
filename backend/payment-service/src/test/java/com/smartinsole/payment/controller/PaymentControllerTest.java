package com.smartinsole.payment.controller;

import com.smartinsole.payment.entity.OrderEntity;
import com.smartinsole.payment.service.PaymentOrderService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Collections;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentControllerTest {

    @Mock
    private PaymentOrderService paymentOrderService;

    private PaymentController controller;

    @BeforeEach
    void setUp() {
        controller = new PaymentController(paymentOrderService);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateCustomer(String username, String customerId) {
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                username, null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_CUSTOMER"))
        );
        auth.setDetails(customerId);
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @Test
    @DisplayName("IDOR protection: CUSTOMER cannot view another customer's wallet or order")
    void testIdorProtectionBlocksCrossCustomerAccess() {
        authenticateCustomer("patient_le", "CUST-8801");

        ResponseEntity<?> walletResp = controller.getWallet("CUST-9999");
        assertEquals(HttpStatus.FORBIDDEN, walletResp.getStatusCode());

        OrderEntity otherOrder = OrderEntity.builder()
                .orderCode("TB999999")
                .customerId("CUST-9999")
                .build();
        when(paymentOrderService.getOrderByCode("TB999999")).thenReturn(Optional.of(otherOrder));

        ResponseEntity<?> orderResp = controller.getOrder("TB999999");
        assertEquals(HttpStatus.FORBIDDEN, orderResp.getStatusCode());
    }

    @Test
    @DisplayName("CUSTOMER can access own wallet and create credit order")
    void testCustomerOwnWalletAndOrder() {
        authenticateCustomer("patient_le", "CUST-8801");
        when(paymentOrderService.getWalletSummary("CUST-8801"))
                .thenReturn(Map.of("customerId", "CUST-8801", "remainingCredits", 5));

        ResponseEntity<?> walletResp = controller.getWallet("CUST-8801");
        assertEquals(HttpStatus.OK, walletResp.getStatusCode());

        PaymentOrderService.OrderInitResponse initResp = PaymentOrderService.OrderInitResponse.builder()
                .gateway("MOMO")
                .requestId("REQ-123")
                .build();
        when(paymentOrderService.createCreditOrder(eq("CUST-8801"), any())).thenReturn(initResp);

        PaymentOrderService.CreateCreditOrderRequest req = PaymentOrderService.CreateCreditOrderRequest.builder()
                .packageId("PKG-3")
                .gateway("MOMO")
                .build();
        ResponseEntity<?> orderResp = controller.createCreditOrder(req);
        assertEquals(HttpStatus.CREATED, orderResp.getStatusCode());
    }

    @Test
    @DisplayName("MoMo IPN returns 403 FORBIDDEN when signature check fails")
    void testMoMoIpnInvalidSignatureReturns403() {
        when(paymentOrderService.handleMoMoIpn(any()))
                .thenThrow(new SecurityException("Invalid HMAC"));
        ResponseEntity<?> resp = controller.handleMoMoIpn(new PaymentOrderService.MoMoIpnRequest());
        assertEquals(HttpStatus.FORBIDDEN, resp.getStatusCode());
    }

    @Test
    @DisplayName("Health check returns UP on port 8083")
    void testHealthCheck() {
        ResponseEntity<Map<String, Object>> resp = controller.healthCheck();
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("UP", resp.getBody().get("status"));
        assertEquals(8083, resp.getBody().get("port"));
    }

    @Test
    @DisplayName("Only staff can list the devices of all customers")
    void testListIssuedDevicesIsStaffOnly() {
        authenticateCustomer("patient_le", "CUST-8801");
        assertEquals(HttpStatus.FORBIDDEN, controller.listIssuedDevices().getStatusCode());
        verify(paymentOrderService, never()).listIssuedDevices();

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "admin", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_ADMIN"))));
        assertEquals(HttpStatus.OK, controller.listIssuedDevices().getStatusCode());
    }
}
