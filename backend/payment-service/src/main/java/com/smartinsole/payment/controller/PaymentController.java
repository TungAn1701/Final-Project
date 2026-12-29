package com.smartinsole.payment.controller;

import com.smartinsole.payment.entity.OrderEntity;
import com.smartinsole.payment.service.PaymentOrderService;
import com.smartinsole.payment.service.StripeCheckoutClient;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping
public class PaymentController {

    private final PaymentOrderService paymentOrderService;

    public PaymentController(PaymentOrderService paymentOrderService) {
        this.paymentOrderService = paymentOrderService;
    }

    private boolean isStaff(Authentication auth) {
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        return auth.getAuthorities().stream().anyMatch(a -> {
            String r = a.getAuthority();
            return "ROLE_ADMIN".equals(r) || "ROLE_CLINICIAN".equals(r)
                    || "ROLE_TECHNICIAN".equals(r) || "ROLE_SERVICE".equals(r);
        });
    }

    private String getOwnCustomerId(Authentication auth) {
        if (auth == null) return null;
        return auth.getDetails() instanceof String ? (String) auth.getDetails() : null;
    }

    /**
     * Resolve customerId safely (prevents IDOR: CUSTOMER role can only act on their own customerId).
     */
    private String resolveAuthorizedCustomerId(String requestedCustomerId, Authentication auth) {
        if (isStaff(auth)) {
            if (requestedCustomerId == null || requestedCustomerId.isBlank()) {
                throw new IllegalArgumentException("Thiếu customerId.");
            }
            return requestedCustomerId.trim();
        }
        String ownId = getOwnCustomerId(auth);
        if (ownId == null || ownId.isBlank()) {
            throw new SecurityException("Tài khoản chưa liên kết mã khách hàng hợp lệ.");
        }
        if (requestedCustomerId != null && !requestedCustomerId.isBlank() && !ownId.equals(requestedCustomerId.trim())) {
            throw new SecurityException("Truy cập bị từ chối: không thể thao tác trên dữ liệu của khách hàng khác.");
        }
        return ownId;
    }

    @PostMapping("/api/v1/orders/device")
    public ResponseEntity<?> createDeviceOrder(@RequestBody PaymentOrderService.CreateDeviceOrderRequest req) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String customerId = resolveAuthorizedCustomerId(req != null ? req.getCustomerId() : null, auth);
            PaymentOrderService.OrderInitResponse resp = paymentOrderService.createDeviceOrder(customerId, req);
            return ResponseEntity.status(HttpStatus.CREATED).body(resp);
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/orders/credits")
    public ResponseEntity<?> createCreditOrder(@RequestBody PaymentOrderService.CreateCreditOrderRequest req) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String customerId = resolveAuthorizedCustomerId(req != null ? req.getCustomerId() : null, auth);
            PaymentOrderService.OrderInitResponse resp = paymentOrderService.createCreditOrder(customerId, req);
            return ResponseEntity.status(HttpStatus.CREATED).body(resp);
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }

    /** All devices that belong to a customer, for the admin screens. */
    @GetMapping("/api/v1/orders/devices")
    public ResponseEntity<?> listIssuedDevices() {
        if (!isStaff(SecurityContextHolder.getContext().getAuthentication())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Chỉ nhân viên được xem danh sách thiết bị."));
        }
        return ResponseEntity.ok(paymentOrderService.listIssuedDevices());
    }

    @GetMapping("/api/v1/orders/{orderCode}")
    public ResponseEntity<?> getOrder(@PathVariable String orderCode) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Optional<OrderEntity> orderOpt = paymentOrderService.getOrderByCode(orderCode);
        if (orderOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy đơn hàng."));
        }
        OrderEntity order = orderOpt.get();
        if (!isStaff(auth) && !order.getCustomerId().equals(getOwnCustomerId(auth))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Không có quyền xem đơn hàng này."));
        }
        return ResponseEntity.ok(order);
    }

    @GetMapping("/api/v1/orders")
    public ResponseEntity<?> listOrders(@RequestParam(required = false) String customerId) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String resolved = resolveAuthorizedCustomerId(customerId, auth);
            return ResponseEntity.ok(paymentOrderService.listOrdersByCustomer(resolved));
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }

    /**
     * MoMo IPN Webhook endpoint — authenticated cryptographically via HMAC-SHA256 signature.
     */
    @PostMapping("/api/v1/payments/momo/ipn")
    public ResponseEntity<?> handleMoMoIpn(@RequestBody PaymentOrderService.MoMoIpnRequest ipn) {
        try {
            PaymentOrderService.PaymentFulfillmentResponse res = paymentOrderService.handleMoMoIpn(ipn);
            return ResponseEntity.ok(res);
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/payments/{orderCode}/confirm-sandbox")
    public ResponseEntity<?> confirmSandbox(@PathVariable String orderCode) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            PaymentOrderService.PaymentFulfillmentResponse res = paymentOrderService.confirmSandboxPayment(
                    orderCode, getOwnCustomerId(auth), isStaff(auth)
            );
            return ResponseEntity.ok(res);
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }

    /** Open (or reopen) Stripe's payment page for an order. */
    @PostMapping("/api/v1/payments/{orderCode}/stripe/checkout")
    public ResponseEntity<?> startStripeCheckout(@PathVariable String orderCode) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return stripeCall(() -> paymentOrderService.startStripeCheckout(orderCode, getOwnCustomerId(auth), isStaff(auth)));
    }

    /** Called when the buyer returns from Stripe: asks Stripe for the real payment state. */
    @PostMapping("/api/v1/payments/{orderCode}/stripe/verify")
    public ResponseEntity<?> verifyStripePayment(@PathVariable String orderCode) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return stripeCall(() -> paymentOrderService.verifyStripePayment(orderCode, getOwnCustomerId(auth), isStaff(auth)));
    }

    /**
     * Stripe webhook endpoint — authenticated by the Stripe-Signature header over the raw body.
     */
    @PostMapping("/api/v1/payments/stripe/webhook")
    public ResponseEntity<?> handleStripeWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "Stripe-Signature", required = false) String signature
    ) {
        return stripeCall(() -> {
            paymentOrderService.handleStripeWebhook(payload, signature);
            return Map.of("received", true);
        });
    }

    private ResponseEntity<?> stripeCall(java.util.function.Supplier<Object> call) {
        try {
            return ResponseEntity.ok(call.get());
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (NoSuchElementException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", ex.getMessage()));
        } catch (IllegalArgumentException | IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        } catch (StripeCheckoutClient.StripeUnavailableException ex) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/api/v1/wallet/{customerId}")
    public ResponseEntity<?> getWallet(@PathVariable String customerId) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String resolved = resolveAuthorizedCustomerId(customerId, auth);
            return ResponseEntity.ok(paymentOrderService.getWalletSummary(resolved));
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/wallet/{customerId}/consume")
    public ResponseEntity<?> consumeCredit(
            @PathVariable String customerId,
            @RequestBody(required = false) Map<String, String> body
    ) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String resolved = resolveAuthorizedCustomerId(customerId, auth);
            String sensorCode = body != null ? body.get("sensorCode") : null;
            String sessionId = body != null ? body.get("sessionId") : null;
            return ResponseEntity.ok(paymentOrderService.consumeScanCredit(resolved, sensorCode, sessionId));
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/wallet/{customerId}/devices/activate")
    public ResponseEntity<?> activateDevice(
            @PathVariable String customerId,
            @RequestBody(required = false) Map<String, String> body
    ) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String resolved = resolveAuthorizedCustomerId(customerId, auth);
            String sensorCode = body != null ? body.get("sensorCode") : null;
            String deviceSize = body != null ? body.get("deviceSize") : null;
            String deviceLabel = body != null ? body.get("deviceLabel") : null;
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(paymentOrderService.activateDeviceBySerial(resolved, sensorCode, deviceSize, deviceLabel));
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/api/v1/orders/manufactured-devices")
    public ResponseEntity<?> registerManufacturedDevices(@RequestBody Map<String, List<String>> body) {
        if (!isStaff(SecurityContextHolder.getContext().getAuthentication())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Chỉ nhân viên được khai báo thiết bị."));
        }
        try {
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(Map.of("added", paymentOrderService.registerManufacturedDevices(body.get("sensorCodes"))));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> healthCheck() {
        Map<String, Object> map = new HashMap<>();
        map.put("status", "UP");
        map.put("service", "payment-service");
        map.put("port", 8083);
        return ResponseEntity.ok(map);
    }
}
