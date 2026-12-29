package com.smartinsole.payment.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Minimal Stripe Checkout client: creates and reads Checkout Sessions, and verifies webhook signatures.
 * Card data is entered on Stripe's own page and never reaches SoleSense.
 */
@Slf4j
@Component
public class StripeCheckoutClient {

    private static final String SESSIONS_PATH = "/v1/checkout/sessions";
    private static final long WEBHOOK_TOLERANCE_SECONDS = 300;

    private final String secretKey;
    private final String webhookSecret;
    private final String apiBase;
    private final String appBaseUrl;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public StripeCheckoutClient(
            @Value("${payment.stripe.secret-key:}") String secretKey,
            @Value("${payment.stripe.webhook-secret:}") String webhookSecret,
            @Value("${payment.stripe.api-base:https://api.stripe.com}") String apiBase,
            @Value("${payment.app-base-url:http://localhost:5173}") String appBaseUrl
    ) {
        this.secretKey = secretKey == null ? "" : secretKey.trim();
        this.webhookSecret = webhookSecret == null ? "" : webhookSecret.trim();
        this.apiBase = apiBase;
        this.appBaseUrl = appBaseUrl;
    }

    /** The parts of a Stripe Checkout Session that settlement depends on. */
    public record Session(
            String id, String url, String status, String paymentStatus,
            String orderCode, long amountTotal, String currency, String paymentIntentId
    ) {
        public boolean isPaid() {
            return "paid".equals(paymentStatus);
        }

        public boolean isOpen() {
            return "open".equals(status);
        }
    }

    /** Stripe could not be reached or refused the request. */
    public static class StripeUnavailableException extends RuntimeException {
        public StripeUnavailableException(String message) {
            super(message);
        }
    }

    public Session createSession(String orderCode, long amountVnd, String productName, String idempotencyKey) {
        String returnUrl = appBaseUrl + "/buy-device?order=" + encode(orderCode) + "&stripe=";
        Map<String, String> form = new LinkedHashMap<>();
        form.put("mode", "payment");
        form.put("payment_method_types[0]", "card");
        form.put("locale", "vi");
        form.put("client_reference_id", orderCode);
        form.put("line_items[0][quantity]", "1");
        // VND has no minor unit, so the amount is sent as whole dong
        form.put("line_items[0][price_data][currency]", "vnd");
        form.put("line_items[0][price_data][unit_amount]", String.valueOf(amountVnd));
        form.put("line_items[0][price_data][product_data][name]", productName);
        form.put("success_url", returnUrl + "success");
        form.put("cancel_url", returnUrl + "cancel");

        String body = form.entrySet().stream()
                .map(e -> encode(e.getKey()) + "=" + encode(e.getValue()))
                .collect(Collectors.joining("&"));
        return toSession(send(request(SESSIONS_PATH)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("Idempotency-Key", idempotencyKey)
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build()));
    }

    public Session retrieveSession(String sessionId) {
        return toSession(send(request(SESSIONS_PATH + "/" + encode(sessionId)).GET().build()));
    }

    /**
     * Verifies the Stripe-Signature header against the raw body.
     *
     * @return the session of a completed checkout event, or null for events that do not concern us
     */
    public Session parseWebhook(String payload, String signatureHeader) {
        if (webhookSecret.isEmpty()) {
            throw new SecurityException("Webhook Stripe chưa được cấu hình.");
        }
        if (payload == null || !isValidSignature(payload, signatureHeader)) {
            throw new SecurityException("Chữ ký webhook Stripe không hợp lệ.");
        }
        try {
            JsonNode event = mapper.readTree(payload);
            String type = event.path("type").asText();
            if (!"checkout.session.completed".equals(type)
                    && !"checkout.session.async_payment_succeeded".equals(type)) {
                return null;
            }
            return toSession(event.path("data").path("object"));
        } catch (IOException ex) {
            throw new IllegalArgumentException("Nội dung webhook Stripe không hợp lệ.");
        }
    }

    private boolean isValidSignature(String payload, String header) {
        if (header == null) {
            return false;
        }
        String timestamp = null;
        for (String part : header.split(",")) {
            if (part.trim().startsWith("t=")) {
                timestamp = part.trim().substring(2);
            }
        }
        if (timestamp == null || !timestamp.matches("\\d{1,12}")
                || Math.abs(System.currentTimeMillis() / 1000 - Long.parseLong(timestamp)) > WEBHOOK_TOLERANCE_SECONDS) {
            return false;
        }
        byte[] expected = hmacHex(timestamp + "." + payload).getBytes(StandardCharsets.UTF_8);
        for (String part : header.split(",")) {
            if (part.trim().startsWith("v1=")
                    && MessageDigest.isEqual(expected, part.trim().substring(3).getBytes(StandardCharsets.UTF_8))) {
                return true;
            }
        }
        return false;
    }

    private String hmacHex(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HmacSHA256 is not available", ex);
        }
    }

    private HttpRequest.Builder request(String path) {
        if (secretKey.isEmpty()) {
            throw new StripeUnavailableException("Chưa cấu hình khóa Stripe trên máy chủ.");
        }
        return HttpRequest.newBuilder(URI.create(apiBase + path))
                .timeout(Duration.ofSeconds(8))
                .header("Authorization", "Bearer " + secretKey);
    }

    private JsonNode send(HttpRequest request) {
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode json = mapper.readTree(response.body());
            if (response.statusCode() != 200) {
                // Type and code only: Stripe's message can contain part of the API key
                log.warn("Stripe returned HTTP {} ({} {})", response.statusCode(),
                        json.path("error").path("type").asText(), json.path("error").path("code").asText());
                throw new StripeUnavailableException("Stripe từ chối yêu cầu thanh toán. Vui lòng thử lại sau.");
            }
            return json;
        } catch (IOException ex) {
            log.warn("Cannot reach Stripe: {}", ex.toString());
            throw new StripeUnavailableException("Không kết nối được tới Stripe. Vui lòng thử lại sau.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new StripeUnavailableException("Yêu cầu tới Stripe bị gián đoạn. Vui lòng thử lại.");
        }
    }

    private static Session toSession(JsonNode n) {
        return new Session(
                n.path("id").asText(null), n.path("url").asText(null),
                n.path("status").asText(), n.path("payment_status").asText(),
                n.path("client_reference_id").asText(null), n.path("amount_total").asLong(-1),
                n.path("currency").asText(), n.path("payment_intent").asText(null)
        );
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
