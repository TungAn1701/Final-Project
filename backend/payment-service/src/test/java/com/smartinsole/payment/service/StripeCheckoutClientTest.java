package com.smartinsole.payment.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.junit.jupiter.api.Assertions.*;

class StripeCheckoutClientTest {

    private static final String SECRET = "unit-test-webhook-secret";
    private static final String PAID_EVENT = """
            {"type":"checkout.session.completed","data":{"object":{"id":"cs_1","status":"complete",
            "payment_status":"paid","client_reference_id":"TB1","amount_total":1890000,"currency":"vnd","payment_intent":"pi_1"}}}""";

    private final StripeCheckoutClient client =
            new StripeCheckoutClient("", SECRET, "http://localhost:1", "http://localhost:5173");

    private static String sign(String body, long timestamp) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return "t=" + timestamp + ",v1=" + HexFormat.of()
                .formatHex(mac.doFinal((timestamp + "." + body).getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    @DisplayName("Signed event is parsed; forged, altered, old or unsigned events are rejected")
    void testWebhookSignature() throws Exception {
        long now = System.currentTimeMillis() / 1000;
        StripeCheckoutClient.Session session = client.parseWebhook(PAID_EVENT, sign(PAID_EVENT, now));
        assertTrue(session.isPaid());
        assertEquals("TB1", session.orderCode());
        assertEquals(1_890_000L, session.amountTotal());

        String altered = PAID_EVENT.replace("TB1", "TB2");
        assertThrows(SecurityException.class, () -> client.parseWebhook(altered, sign(PAID_EVENT, now)));
        assertThrows(SecurityException.class, () -> client.parseWebhook(PAID_EVENT, sign(PAID_EVENT, now - 3600)));
        assertThrows(SecurityException.class, () -> client.parseWebhook(PAID_EVENT, null));

        StripeCheckoutClient unconfigured = new StripeCheckoutClient("", "", "http://localhost:1", "http://localhost:5173");
        assertThrows(SecurityException.class, () -> unconfigured.parseWebhook(PAID_EVENT, sign(PAID_EVENT, now)));
    }

    @Test
    @DisplayName("Other event types are ignored, and a missing API key is reported")
    void testIgnoredEventAndMissingKey() throws Exception {
        String other = "{\"type\":\"charge.refunded\"}";
        assertNull(client.parseWebhook(other, sign(other, System.currentTimeMillis() / 1000)));
        assertThrows(StripeCheckoutClient.StripeUnavailableException.class, () -> client.retrieveSession("cs_1"));
    }
}
