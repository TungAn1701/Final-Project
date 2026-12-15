package com.smartinsole.payment.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Cryptographic HMAC-SHA256 signer and constant-time verifier following MoMo Payment Gateway API v2 specification.
 */
@Service
public class MoMoSignatureService {

    private static final String HMAC_SHA256 = "HmacSHA256";

    @Value("${payment.momo.partner-code:MOMOSOLESENSE2026}")
    private String partnerCode = "MOMOSOLESENSE2026";

    @Value("${payment.momo.access-key:F8BBA842ECF85}")
    private String accessKey = "F8BBA842ECF85";

    @Value("${payment.momo.secret-key:K951B6PE1waDMi640xX08PD3vg6EkVlz}")
    private String secretKey = "K951B6PE1waDMi640xX08PD3vg6EkVlz";

    public MoMoSignatureService() {
    }

    public MoMoSignatureService(String partnerCode, String accessKey, String secretKey) {
        this.partnerCode = partnerCode;
        this.accessKey = accessKey;
        this.secretKey = secretKey;
    }

    public String getPartnerCode() {
        return partnerCode;
    }

    public String getAccessKey() {
        return accessKey;
    }

    public String signCreateRequest(
            long amount,
            String extraData,
            String ipnUrl,
            String orderId,
            String orderInfo,
            String redirectUrl,
            String requestId,
            String requestType
    ) {
        String rawHash = "accessKey=" + accessKey
                + "&amount=" + amount
                + "&extraData=" + (extraData != null ? extraData : "")
                + "&ipnUrl=" + ipnUrl
                + "&orderId=" + orderId
                + "&orderInfo=" + orderInfo
                + "&partnerCode=" + partnerCode
                + "&redirectUrl=" + redirectUrl
                + "&requestId=" + requestId
                + "&requestType=" + requestType;
        return hmacSha256Hex(rawHash, secretKey);
    }

    public String signIpnPayload(
            long amount,
            String extraData,
            String message,
            String orderId,
            String orderInfo,
            String orderType,
            String payType,
            String requestId,
            long responseTime,
            int resultCode,
            String transId
    ) {
        String rawHash = "accessKey=" + accessKey
                + "&amount=" + amount
                + "&extraData=" + (extraData != null ? extraData : "")
                + "&message=" + (message != null ? message : "")
                + "&orderId=" + orderId
                + "&orderInfo=" + (orderInfo != null ? orderInfo : "")
                + "&orderType=" + (orderType != null ? orderType : "momo_wallet")
                + "&partnerCode=" + partnerCode
                + "&payType=" + (payType != null ? payType : "qr")
                + "&requestId=" + requestId
                + "&responseTime=" + responseTime
                + "&resultCode=" + resultCode
                + "&transId=" + (transId != null ? transId : "");
        return hmacSha256Hex(rawHash, secretKey);
    }

    public boolean verifyIpnSignature(
            String providedSignature,
            long amount,
            String extraData,
            String message,
            String orderId,
            String orderInfo,
            String orderType,
            String payType,
            String requestId,
            long responseTime,
            int resultCode,
            String transId
    ) {
        if (providedSignature == null || providedSignature.isBlank()) {
            return false;
        }
        String expected = signIpnPayload(
                amount, extraData, message, orderId, orderInfo, orderType,
                payType, requestId, responseTime, resultCode, transId
        );
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                providedSignature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8)
        );
    }

    public String hmacSha256Hex(String data, String key) {
        try {
            Mac mac = Mac.getInstance(HMAC_SHA256);
            SecretKeySpec spec = new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), HMAC_SHA256);
            mac.init(spec);
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(raw.length * 2);
            for (byte b : raw) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256 signature", e);
        }
    }
}
