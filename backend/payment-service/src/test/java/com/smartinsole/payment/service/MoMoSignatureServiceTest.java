package com.smartinsole.payment.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class MoMoSignatureServiceTest {

    private MoMoSignatureService signatureService;

    @BeforeEach
    void setUp() {
        signatureService = new MoMoSignatureService("MOMOSOLESENSE2026", "F8BBA842ECF85", "K951B6PE1waDMi640xX08PD3vg6EkVlz");
    }

    @Test
    @DisplayName("Create request HMAC-SHA256 signature is deterministic 64-char hex")
    void testSignCreateRequestDeterministic() {
        String sig1 = signatureService.signCreateRequest(
                1890000L, "", "http://localhost:8000/api/v1/payments/momo/ipn",
                "TB123456", "Test Order", "http://localhost:5173/portal/profile",
                "REQ-001", "captureWallet"
        );
        String sig2 = signatureService.signCreateRequest(
                1890000L, "", "http://localhost:8000/api/v1/payments/momo/ipn",
                "TB123456", "Test Order", "http://localhost:5173/portal/profile",
                "REQ-001", "captureWallet"
        );
        assertEquals(64, sig1.length());
        assertEquals(sig1, sig2);
    }

    @Test
    @DisplayName("Valid MoMo IPN signature verifies true and tampered amount verifies false")
    void testVerifyIpnSignature() {
        String sig = signatureService.signIpnPayload(
                1890000L, "", "Successful.", "TB123456", "Order Info",
                "momo_wallet", "qr", "REQ-001", 1700000000000L, 0, "TX-999"
        );

        assertTrue(signatureService.verifyIpnSignature(
                sig, 1890000L, "", "Successful.", "TB123456", "Order Info",
                "momo_wallet", "qr", "REQ-001", 1700000000000L, 0, "TX-999"
        ));

        // Tampered amount must fail HMAC verification
        assertFalse(signatureService.verifyIpnSignature(
                sig, 1000L, "", "Successful.", "TB123456", "Order Info",
                "momo_wallet", "qr", "REQ-001", 1700000000000L, 0, "TX-999"
        ));

        // Blank or forged signature must fail
        assertFalse(signatureService.verifyIpnSignature(
                "", 1890000L, "", "Successful.", "TB123456", "Order Info",
                "momo_wallet", "qr", "REQ-001", 1700000000000L, 0, "TX-999"
        ));
    }
}
