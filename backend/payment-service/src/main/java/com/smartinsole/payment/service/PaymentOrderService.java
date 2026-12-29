package com.smartinsole.payment.service;

import com.smartinsole.payment.entity.CustomerDeviceEntity;
import com.smartinsole.payment.entity.ManufacturedDeviceEntity;
import com.smartinsole.payment.entity.OrderEntity;
import com.smartinsole.payment.entity.PaymentTransactionEntity;
import com.smartinsole.payment.entity.ScanCreditLedgerEntity;
import com.smartinsole.payment.repository.CustomerDeviceRepository;
import com.smartinsole.payment.repository.ManufacturedDeviceRepository;
import com.smartinsole.payment.repository.OrderRepository;
import com.smartinsole.payment.repository.PaymentTransactionRepository;
import com.smartinsole.payment.repository.ScanCreditLedgerRepository;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class PaymentOrderService {

    public static final long DEVICE_UNIT_PRICE_VND = 1_890_000L;
    public static final int DEVICE_BONUS_CREDITS = 5;

    private static final Map<String, CreditPackage> CREDIT_PACKAGES = Map.of(
            "PKG-1", new CreditPackage("PKG-1", 1, 50_000L),
            "PKG-3", new CreditPackage("PKG-3", 3, 120_000L),
            "PKG-5", new CreditPackage("PKG-5", 5, 180_000L)
    );

    private static final Map<String, Double> SIZE_TO_EU = Map.of(
            "S", 37.5,
            "M", 41.0,
            "L", 44.0
    );

    public static final String WALLET_LOCK_PREFIX = "lock:wallet:";
    private static final Duration WALLET_LOCK_TTL = Duration.ofSeconds(5);
    private static final DefaultRedisScript<Long> UNLOCK_SCRIPT = new DefaultRedisScript<>(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class
    );

    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository txRepository;
    private final CustomerDeviceRepository deviceRepository;
    private final ScanCreditLedgerRepository ledgerRepository;
    private final ManufacturedDeviceRepository manufacturedRepository;
    private final MoMoSignatureService momoSignatureService;
    private final StringRedisTemplate redisTemplate;
    private final StripeCheckoutClient stripeClient;
    private final ConcurrentHashMap<String, Object> localWalletLocks = new ConcurrentHashMap<>();
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${payment.sandbox-enabled:true}")
    private boolean sandboxEnabled = true;

    @Value("${payment.momo.redirect-url:http://localhost:5173/portal/profile}")
    private String momoRedirectUrl = "http://localhost:5173/portal/profile";

    @Value("${payment.momo.ipn-url:http://localhost:8000/api/v1/payments/momo/ipn}")
    private String momoIpnUrl = "http://localhost:8000/api/v1/payments/momo/ipn";

    @Autowired
    public PaymentOrderService(
            OrderRepository orderRepository,
            PaymentTransactionRepository txRepository,
            CustomerDeviceRepository deviceRepository,
            ScanCreditLedgerRepository ledgerRepository,
            ManufacturedDeviceRepository manufacturedRepository,
            MoMoSignatureService momoSignatureService,
            @Autowired(required = false) StringRedisTemplate redisTemplate,
            StripeCheckoutClient stripeClient
    ) {
        this.orderRepository = orderRepository;
        this.txRepository = txRepository;
        this.deviceRepository = deviceRepository;
        this.ledgerRepository = ledgerRepository;
        this.manufacturedRepository = manufacturedRepository;
        this.momoSignatureService = momoSignatureService;
        this.redisTemplate = redisTemplate;
        this.stripeClient = stripeClient;
    }

    public PaymentOrderService(
            OrderRepository orderRepository,
            PaymentTransactionRepository txRepository,
            CustomerDeviceRepository deviceRepository,
            ScanCreditLedgerRepository ledgerRepository,
            ManufacturedDeviceRepository manufacturedRepository,
            MoMoSignatureService momoSignatureService,
            StringRedisTemplate redisTemplate
    ) {
        this(orderRepository, txRepository, deviceRepository, ledgerRepository, manufacturedRepository,
                momoSignatureService, redisTemplate, null);
    }

    public PaymentOrderService(
            OrderRepository orderRepository,
            PaymentTransactionRepository txRepository,
            CustomerDeviceRepository deviceRepository,
            ScanCreditLedgerRepository ledgerRepository,
            ManufacturedDeviceRepository manufacturedRepository,
            MoMoSignatureService momoSignatureService
    ) {
        this(orderRepository, txRepository, deviceRepository, ledgerRepository, manufacturedRepository, momoSignatureService, null);
    }

    public record CreditPackage(String id, int credits, long priceVnd) {}

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CreateDeviceOrderRequest {
        private String customerId;
        private String deviceSize; // S | M | L
        private int quantity;
        private String gateway; // MOMO | STRIPE
        private String recipientName;
        private String phoneNumber;
        private String shippingAddress;
        private String notes;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CreateCreditOrderRequest {
        private String customerId;
        private String packageId; // PKG-1 | PKG-3 | PKG-5
        private String gateway; // MOMO | STRIPE
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class MoMoIpnRequest {
        private String partnerCode;
        private String orderId;
        private String requestId;
        private long amount;
        private String orderInfo;
        private String orderType;
        private String transId;
        private int resultCode;
        private String message;
        private String payType;
        private long responseTime;
        private String extraData;
        private String signature;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OrderInitResponse {
        private OrderEntity order;
        private String requestId;
        private String gateway;
        private String payUrl;
        private String qrCodeUrl;
        private String signature;
        private boolean sandboxMode;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PaymentFulfillmentResponse {
        private boolean alreadyProcessed;
        private OrderEntity order;
        private List<CustomerDeviceEntity> newlyIssuedDevices;
        private int creditsAdded;
        private int remainingCredits;
    }

    @Transactional
    public OrderInitResponse createDeviceOrder(String resolvedCustomerId, CreateDeviceOrderRequest req) {
        String size = req.getDeviceSize() != null ? req.getDeviceSize().trim().toUpperCase() : "M";
        if (!SIZE_TO_EU.containsKey(size)) {
            throw new IllegalArgumentException("Kích cỡ cảm biến không hợp lệ (chỉ chấp nhận S, M hoặc L).");
        }
        int qty = req.getQuantity() > 0 ? req.getQuantity() : 1;
        if (qty > 10) {
            throw new IllegalArgumentException("Số lượng mỗi đơn hàng tối đa 10 thiết bị.");
        }
        if (req.getRecipientName() == null || req.getRecipientName().trim().isEmpty()) {
            throw new IllegalArgumentException("Vui lòng nhập họ tên người nhận.");
        }
        if (req.getPhoneNumber() == null || !req.getPhoneNumber().trim().matches("^0\\d{9}$")) {
            throw new IllegalArgumentException("Số điện thoại nhận hàng phải gồm 10 chữ số bắt đầu bằng 0.");
        }
        if (req.getShippingAddress() == null || req.getShippingAddress().trim().length() < 6) {
            throw new IllegalArgumentException("Địa chỉ giao hàng phải có tối thiểu 6 ký tự.");
        }

        String gateway = normalizeGateway(req.getGateway());
        String orderCode = "TB" + String.format("%06d", secureRandom.nextInt(900000) + 100000);
        long totalAmount = DEVICE_UNIT_PRICE_VND * qty;
        int bonusCredits = DEVICE_BONUS_CREDITS * qty;

        OrderEntity order = OrderEntity.builder()
                .id(UUID.randomUUID().toString())
                .orderCode(orderCode)
                .customerId(resolvedCustomerId)
                .orderType("DEVICE")
                .deviceSize(size)
                .quantity(qty)
                .bonusCredits(bonusCredits)
                .amountVnd(totalAmount)
                .gateway(gateway)
                .status("PENDING")
                .recipientName(req.getRecipientName().trim())
                .phoneNumber(req.getPhoneNumber().trim())
                .shippingAddress(req.getShippingAddress().trim())
                .notes(req.getNotes())
                .build();
        orderRepository.save(order);

        return initiateGatewayTransaction(order, "Thanh toán cảm biến SoleSense Size " + size + " x" + qty);
    }

    @Transactional
    public OrderInitResponse createCreditOrder(String resolvedCustomerId, CreateCreditOrderRequest req) {
        String pkgId = req.getPackageId() != null ? req.getPackageId().trim().toUpperCase() : "PKG-1";
        CreditPackage pkg = CREDIT_PACKAGES.get(pkgId);
        if (pkg == null) {
            throw new IllegalArgumentException("Gói lượt quét không hợp lệ (PKG-1, PKG-3, PKG-5).");
        }
        String gateway = normalizeGateway(req.getGateway());
        String orderCode = "DH" + String.format("%06d", secureRandom.nextInt(900000) + 100000);

        OrderEntity order = OrderEntity.builder()
                .id(UUID.randomUUID().toString())
                .orderCode(orderCode)
                .customerId(resolvedCustomerId)
                .orderType("CREDITS")
                .quantity(1)
                .bonusCredits(pkg.credits())
                .amountVnd(pkg.priceVnd())
                .gateway(gateway)
                .status("PENDING")
                .notes("Mua thêm " + pkg.credits() + " lượt quét (" + pkg.id() + ")")
                .build();
        orderRepository.save(order);

        return initiateGatewayTransaction(order, "Mua gói +" + pkg.credits() + " lượt quét SoleSense");
    }

    private OrderInitResponse initiateGatewayTransaction(OrderEntity order, String orderInfo) {
        String requestId = "REQ-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        String gateway = order.getGateway();
        String signature = null;
        // Stripe orders get their payment page from startStripeCheckout
        String payUrl = null;
        String qrCodeUrl = null;

        if ("MOMO".equals(gateway)) {
            signature = momoSignatureService.signCreateRequest(
                    order.getAmountVnd(),
                    "",
                    momoIpnUrl,
                    order.getOrderCode(),
                    orderInfo,
                    momoRedirectUrl,
                    requestId,
                    "captureWallet"
            );
            payUrl = "https://test-payment.momo.vn/v2/gateway/pay?orderId=" + order.getOrderCode() + "&requestId=" + requestId;
            qrCodeUrl = "momo://app?action=payWithApp&partnerCode=" + momoSignatureService.getPartnerCode()
                    + "&orderId=" + order.getOrderCode() + "&amount=" + order.getAmountVnd();
        }

        PaymentTransactionEntity tx = PaymentTransactionEntity.builder()
                .id(UUID.randomUUID().toString())
                .orderId(order.getId())
                .orderCode(order.getOrderCode())
                .requestId(requestId)
                .gateway(gateway)
                .amountVnd(order.getAmountVnd())
                .payUrl(payUrl)
                .qrCodeUrl(qrCodeUrl)
                .signature(signature)
                .status("INITIATED")
                .rawMessage(orderInfo)
                .build();
        txRepository.save(tx);

        return OrderInitResponse.builder()
                .order(order)
                .requestId(requestId)
                .gateway(gateway)
                .payUrl(payUrl)
                .qrCodeUrl(qrCodeUrl)
                .signature(signature)
                .sandboxMode(sandboxEnabled)
                .build();
    }

    /**
     * Handle MoMo IPN Webhook with mandatory HMAC-SHA256 signature verification & idempotency protection.
     */
    @Transactional
    public PaymentFulfillmentResponse handleMoMoIpn(MoMoIpnRequest ipn) {
        if (ipn == null || ipn.getOrderId() == null || ipn.getRequestId() == null) {
            throw new IllegalArgumentException("Thiếu thông tin orderId hoặc requestId trong IPN.");
        }

        boolean validSig = momoSignatureService.verifyIpnSignature(
                ipn.getSignature(),
                ipn.getAmount(),
                ipn.getExtraData(),
                ipn.getMessage(),
                ipn.getOrderId(),
                ipn.getOrderInfo(),
                ipn.getOrderType(),
                ipn.getPayType(),
                ipn.getRequestId(),
                ipn.getResponseTime(),
                ipn.getResultCode(),
                ipn.getTransId()
        );
        if (!validSig) {
            log.warn("Rejected MoMo IPN with invalid HMAC-SHA256 signature for order {}", ipn.getOrderId());
            throw new SecurityException("Chữ ký HMAC-SHA256 của MoMo IPN không hợp lệ.");
        }

        OrderEntity order = orderRepository.findByOrderCodeForUpdate(ipn.getOrderId())
                .orElseThrow(() -> new NoSuchElementException("Không tìm thấy đơn hàng: " + ipn.getOrderId()));

        if (ipn.getAmount() != order.getAmountVnd()) {
            throw new SecurityException("Số tiền trong IPN không khớp với giá trị đơn hàng.");
        }

        return fulfillPayment(order, ipn.getResultCode(), ipn.getTransId(), ipn.getMessage());
    }

    /**
     * Confirm a simulated MoMo payment using real internal HMAC verification. Stripe orders are settled only by Stripe.
     */
    @Transactional
    public PaymentFulfillmentResponse confirmSandboxPayment(String orderCode, String requesterCustomerId, boolean isStaff) {
        if (!sandboxEnabled) {
            throw new IllegalStateException("Chế độ xác nhận Sandbox đang tắt.");
        }
        OrderEntity order = orderRepository.findByOrderCodeForUpdate(orderCode)
                .orElseThrow(() -> new NoSuchElementException("Không tìm thấy đơn hàng: " + orderCode));

        if (!isStaff && !order.getCustomerId().equals(requesterCustomerId)) {
            throw new SecurityException("Bạn không có quyền xác nhận thanh toán cho đơn hàng này.");
        }
        if (!"MOMO".equals(order.getGateway())) {
            throw new IllegalStateException("Đơn hàng này thanh toán qua Stripe, không thể xác nhận giả lập.");
        }

        PaymentTransactionEntity tx = txRepository.findByOrderCode(orderCode).orElse(null);
        String requestId = tx != null ? tx.getRequestId() : "REQ-" + orderCode;
        String transId = "MOMO-TX-" + (100000000 + secureRandom.nextInt(900000000));

        long now = System.currentTimeMillis();
        String sig = momoSignatureService.signIpnPayload(
                order.getAmountVnd(), "", "Successful.", order.getOrderCode(),
                tx != null ? tx.getRawMessage() : "", "momo_wallet", "qr",
                requestId, now, 0, transId
        );
        MoMoIpnRequest syntheticIpn = MoMoIpnRequest.builder()
                .partnerCode(momoSignatureService.getPartnerCode())
                .orderId(order.getOrderCode())
                .requestId(requestId)
                .amount(order.getAmountVnd())
                .orderInfo(tx != null ? tx.getRawMessage() : "")
                .orderType("momo_wallet")
                .payType("qr")
                .transId(transId)
                .resultCode(0)
                .message("Successful.")
                .responseTime(now)
                .extraData("")
                .signature(sig)
                .build();
        return handleMoMoIpn(syntheticIpn);
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class StripePaymentResponse {
        private OrderEntity order;
        private String checkoutUrl; // Stripe payment page, set only while the order still has to be paid
        private boolean paid;
        private boolean expired;
        private List<CustomerDeviceEntity> devices;
    }

    /**
     * Open Stripe's payment page for an unpaid order. An unfinished page is reused, so that one order
     * never has two pages open that could both be paid.
     */
    @Transactional
    public StripePaymentResponse startStripeCheckout(String orderCode, String requesterCustomerId, boolean isStaff) {
        OrderEntity order = lockOwnOrder(orderCode, requesterCustomerId, isStaff);
        if ("PAID".equals(order.getStatus())) {
            return stripeResponse(order, null);
        }
        PaymentTransactionEntity tx = txRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new NoSuchElementException("Không tìm thấy giao dịch của đơn hàng: " + orderCode));

        String previousSessionId = stripeSessionId(tx);
        if (previousSessionId != null) {
            StripeCheckoutClient.Session previous = stripeClient.retrieveSession(previousSessionId);
            if (previous.isPaid()) {
                settleStripeSession(order, previous);
                return stripeResponse(order, null);
            }
            if (previous.isOpen()) {
                return stripeResponse(order, previous);
            }
        }

        String productName = "DEVICE".equals(order.getOrderType())
                ? "Cảm biến SoleSense Size " + order.getDeviceSize() + " x" + order.getQuantity()
                : "SoleSense +" + order.getBonusCredits() + " lượt quét";
        StripeCheckoutClient.Session session = stripeClient.createSession(
                orderCode, order.getAmountVnd(), productName,
                order.getId() + ":" + (previousSessionId != null ? previousSessionId : "first")
        );

        order.setGateway("STRIPE");
        order.setStatus("PENDING");
        orderRepository.save(order);
        tx.setGateway("STRIPE");
        tx.setStatus("INITIATED");
        tx.setGatewayTransId(session.id());
        tx.setPayUrl(null);
        tx.setQrCodeUrl(null);
        tx.setSignature(null);
        txRepository.save(tx);
        return stripeResponse(order, session);
    }

    /** Ask Stripe whether the order has been paid, and settle it if so. */
    @Transactional
    public StripePaymentResponse verifyStripePayment(String orderCode, String requesterCustomerId, boolean isStaff) {
        OrderEntity order = lockOwnOrder(orderCode, requesterCustomerId, isStaff);
        if ("PAID".equals(order.getStatus())) {
            return stripeResponse(order, null);
        }
        String sessionId = txRepository.findByOrderCode(orderCode).map(this::stripeSessionId).orElse(null);
        if (sessionId == null) {
            throw new IllegalStateException("Đơn hàng này chưa mở thanh toán Stripe.");
        }
        StripeCheckoutClient.Session session = stripeClient.retrieveSession(sessionId);
        if (session.isPaid()) {
            settleStripeSession(order, session);
        }
        return stripeResponse(order, session);
    }

    /** Settle an order from a signed Stripe webhook. Events for unknown orders are ignored. */
    @Transactional
    public void handleStripeWebhook(String payload, String signatureHeader) {
        StripeCheckoutClient.Session session = stripeClient.parseWebhook(payload, signatureHeader);
        if (session == null || !session.isPaid() || session.orderCode() == null) {
            return;
        }
        Optional<OrderEntity> order = orderRepository.findByOrderCodeForUpdate(session.orderCode());
        if (order.isEmpty()) {
            log.warn("Ignored Stripe webhook for unknown order {}", session.orderCode());
            return;
        }
        settleStripeSession(order.get(), session);
    }

    private void settleStripeSession(OrderEntity order, StripeCheckoutClient.Session session) {
        if (!order.getOrderCode().equals(session.orderCode())
                || session.amountTotal() != order.getAmountVnd()
                || !"vnd".equalsIgnoreCase(session.currency())) {
            log.error("Stripe session {} does not match order {}", session.id(), order.getOrderCode());
            throw new SecurityException("Giao dịch Stripe không khớp với đơn hàng.");
        }
        fulfillPayment(order, 0,
                session.paymentIntentId() != null ? session.paymentIntentId() : session.id(),
                "Stripe Checkout paid");
    }

    private OrderEntity lockOwnOrder(String orderCode, String requesterCustomerId, boolean isStaff) {
        OrderEntity order = orderRepository.findByOrderCodeForUpdate(orderCode)
                .orElseThrow(() -> new NoSuchElementException("Không tìm thấy đơn hàng: " + orderCode));
        if (!isStaff && !order.getCustomerId().equals(requesterCustomerId)) {
            throw new SecurityException("Bạn không có quyền thanh toán đơn hàng này.");
        }
        return order;
    }

    private String stripeSessionId(PaymentTransactionEntity tx) {
        String id = tx.getGatewayTransId();
        return id != null && id.startsWith("cs_") ? id : null;
    }

    private StripePaymentResponse stripeResponse(OrderEntity order, StripeCheckoutClient.Session session) {
        boolean paid = "PAID".equals(order.getStatus());
        return StripePaymentResponse.builder()
                .order(order)
                .paid(paid)
                .checkoutUrl(!paid && session != null && session.isOpen() ? session.url() : null)
                .expired(!paid && session != null && "expired".equals(session.status()))
                .devices(paid ? deviceRepository.findByOrderCode(order.getOrderCode()) : Collections.emptyList())
                .build();
    }

    private PaymentFulfillmentResponse fulfillPayment(OrderEntity order, int resultCode, String transId, String message) {
        // Idempotency guard: never double-issue devices or credits
        if ("PAID".equals(order.getStatus())) {
            int remaining = ledgerRepository.sumCreditsByCustomerId(order.getCustomerId());
            return PaymentFulfillmentResponse.builder()
                    .alreadyProcessed(true)
                    .order(order)
                    .newlyIssuedDevices(Collections.emptyList())
                    .creditsAdded(0)
                    .remainingCredits(remaining)
                    .build();
        }

        PaymentTransactionEntity tx = txRepository.findByOrderCode(order.getOrderCode()).orElse(null);
        if (resultCode != 0) {
            order.setStatus("FAILED");
            orderRepository.save(order);
            if (tx != null) {
                tx.setResultCode(resultCode);
                tx.setStatus("FAILED");
                tx.setRawMessage(message);
                txRepository.save(tx);
            }
            int remaining = ledgerRepository.sumCreditsByCustomerId(order.getCustomerId());
            return PaymentFulfillmentResponse.builder()
                    .alreadyProcessed(false)
                    .order(order)
                    .newlyIssuedDevices(Collections.emptyList())
                    .creditsAdded(0)
                    .remainingCredits(remaining)
                    .build();
        }

        order.setStatus("PAID");
        orderRepository.save(order);

        if (tx != null) {
            tx.setGatewayTransId(transId);
            tx.setResultCode(0);
            tx.setStatus("SUCCESS");
            tx.setRawMessage(message);
            txRepository.save(tx);
        }

        List<CustomerDeviceEntity> issuedDevices = new ArrayList<>();
        if ("DEVICE".equals(order.getOrderType())) {
            for (int i = 0; i < order.getQuantity(); i++) {
                String shortCode = generateUniqueShortCode();
                String sensorCode = "SN-INS-2026-" + shortCode;
                CustomerDeviceEntity device = CustomerDeviceEntity.builder()
                        .id(UUID.randomUUID().toString())
                        .customerId(order.getCustomerId())
                        .sensorCode(sensorCode)
                        .shortCode(shortCode)
                        .deviceLabel("Cảm biến SoleSense (Size " + order.getDeviceSize() + ")")
                        .deviceSize(order.getDeviceSize())
                        .shoeSizeEu(SIZE_TO_EU.getOrDefault(order.getDeviceSize(), 41.0))
                        .orderCode(order.getOrderCode())
                        .status("ACTIVE")
                        .build();
                issuedDevices.add(deviceRepository.save(device));
            }
        }

        if (order.getBonusCredits() > 0) {
            ScanCreditLedgerEntity creditEntry = ScanCreditLedgerEntity.builder()
                    .id(UUID.randomUUID().toString())
                    .customerId(order.getCustomerId())
                    .delta(order.getBonusCredits())
                    .reason("DEVICE".equals(order.getOrderType()) ? "ORDER_BONUS" : "CREDIT_TOPUP")
                    .referenceId(order.getOrderCode())
                    .sensorCode(issuedDevices.isEmpty() ? null : issuedDevices.get(0).getSensorCode())
                    .build();
            ledgerRepository.save(creditEntry);
        }

        int remaining = ledgerRepository.sumCreditsByCustomerId(order.getCustomerId());
        log.info("Fulfilled order {} ({}): +{} credits, {} devices issued for customer {}",
                order.getOrderCode(), order.getGateway(), order.getBonusCredits(), issuedDevices.size(), order.getCustomerId());

        return PaymentFulfillmentResponse.builder()
                .alreadyProcessed(false)
                .order(order)
                .newlyIssuedDevices(issuedDevices)
                .creditsAdded(order.getBonusCredits())
                .remainingCredits(remaining)
                .build();
    }

    public List<CustomerDeviceEntity> listIssuedDevices() {
        return deviceRepository.findAll();
    }

    public Map<String, Object> getWalletSummary(String customerId) {
        int remaining = ledgerRepository.sumCreditsByCustomerId(customerId);
        int used = ledgerRepository.sumConsumedCreditsByCustomerId(customerId);
        List<CustomerDeviceEntity> devices = deviceRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
        List<OrderEntity> orders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);

        Map<String, Object> summary = new HashMap<>();
        summary.put("customerId", customerId);
        summary.put("unlimitedScan", true);
        summary.put("remainingCredits", Math.max(0, remaining));
        summary.put("usedCredits", used);
        summary.put("devices", devices);
        summary.put("orders", orders);
        return summary;
    }

    /** Staff register serials of devices that left the factory; returns how many were new. */
    @Transactional
    public int registerManufacturedDevices(List<String> sensorCodes) {
        if (sensorCodes == null || sensorCodes.isEmpty() || sensorCodes.size() > 500) {
            throw new IllegalArgumentException("Cần từ 1 đến 500 mã Serial.");
        }
        int added = 0;
        for (String raw : new LinkedHashSet<>(sensorCodes)) {
            String code = raw == null ? "" : raw.trim().toUpperCase();
            if (code.length() > 40 || !code.matches("^SN-[A-Z0-9-]+$")) {
                throw new IllegalArgumentException("Mã Serial không hợp lệ: " + raw);
            }
            if (!manufacturedRepository.existsById(code)) {
                manufacturedRepository.save(ManufacturedDeviceEntity.builder().sensorCode(code).build());
                added++;
            }
        }
        return added;
    }

    @Transactional
    public Map<String, Object> activateDeviceBySerial(
            String customerId,
            String rawSensorCode,
            String deviceSize,
            String customLabel
    ) {
        if (rawSensorCode == null || rawSensorCode.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập mã Serial thiết bị (ví dụ: SN-INS-2026-8809 hoặc 8809).");
        }
        String normalized = rawSensorCode.trim().toUpperCase().replaceAll("\\s+", "");
        String shortCode;
        String sensorCode;
        if (normalized.matches("^\\d{4,6}$")) {
            shortCode = normalized;
            sensorCode = "SN-INS-2026-" + normalized;
        } else if (normalized.matches("^SN-[A-Z0-9-]+$")) {
            sensorCode = normalized;
            String[] parts = normalized.split("-");
            shortCode = parts[parts.length - 1];
            if (shortCode.length() > 10) {
                shortCode = shortCode.substring(shortCode.length() - 4);
            }
        } else {
            throw new IllegalArgumentException("Định dạng mã Serial không hợp lệ. Nhập 4 chữ số (vd: 8809) hoặc mã SN-INS-2026-XXXX.");
        }

        Optional<CustomerDeviceEntity> existingOpt = deviceRepository.findBySensorCode(sensorCode);
        if (existingOpt.isPresent()) {
            CustomerDeviceEntity existing = existingOpt.get();
            if (customerId.equals(existing.getCustomerId())) {
                Map<String, Object> res = new HashMap<>();
                res.put("activated", true);
                res.put("alreadyLinked", true);
                res.put("device", existing);
                return res;
            }
            throw new IllegalStateException("Mã thiết bị " + sensorCode + " đã được kích hoạt trên tài khoản khác.");
        }

        if (!manufacturedRepository.existsById(sensorCode)) {
            throw new IllegalArgumentException("Không tìm thấy thiết bị " + sensorCode + ". Vui lòng kiểm tra lại mã Serial in trên thiết bị.");
        }

        String size = (deviceSize != null && SIZE_TO_EU.containsKey(deviceSize.trim().toUpperCase()))
                ? deviceSize.trim().toUpperCase()
                : "M";
        String label = (customLabel != null && !customLabel.isBlank())
                ? customLabel.trim()
                : "Cảm biến SoleSense (Size " + size + ")";

        CustomerDeviceEntity device = CustomerDeviceEntity.builder()
                .id(UUID.randomUUID().toString())
                .customerId(customerId)
                .sensorCode(sensorCode)
                .shortCode(shortCode)
                .deviceLabel(label)
                .deviceSize(size)
                .shoeSizeEu(SIZE_TO_EU.getOrDefault(size, 41.0))
                .orderCode("MANUAL-ACTIVATE")
                .status("ACTIVE")
                .build();
        CustomerDeviceEntity saved = deviceRepository.save(device);
        log.info("Manually activated device {} for customer {}", sensorCode, customerId);

        Map<String, Object> res = new HashMap<>();
        res.put("activated", true);
        res.put("alreadyLinked", false);
        res.put("device", saved);
        return res;
    }

    /**
     * Deliberately not @Transactional: the debit must commit (inside ledgerRepository.save) before the wallet lock is released.
     */
    public Map<String, Object> consumeScanCredit(String customerId, String sensorCode, String sessionId) {
        String lockKey = WALLET_LOCK_PREFIX + customerId;
        String lockToken = UUID.randomUUID().toString();
        boolean acquiredRedisLock = acquireWalletRedisLock(lockKey, lockToken);
        if (redisTemplate != null && !acquiredRedisLock) {
            throw new IllegalStateException("Ví lượt quét đang xử lý giao dịch đồng thời. Vui lòng thử lại sau giây lát.");
        }

        Object localMonitor = localWalletLocks.computeIfAbsent(customerId, k -> new Object());
        try {
            synchronized (localMonitor) {
                int remaining = ledgerRepository.sumCreditsByCustomerId(customerId);
                if (remaining <= 0) {
                    throw new IllegalStateException("Tài khoản đã hết lượt quét (0 lượt). Vui lòng mua thêm lượt quét.");
                }

                ScanCreditLedgerEntity debit = ScanCreditLedgerEntity.builder()
                        .id(UUID.randomUUID().toString())
                        .customerId(customerId)
                        .delta(-1)
                        .reason("SCAN_CONSUMED")
                        .referenceId(sessionId != null ? sessionId : "SESS-" + System.currentTimeMillis())
                        .sensorCode(sensorCode)
                        .build();
                ledgerRepository.save(debit);

                int after = remaining - 1;
                Map<String, Object> res = new HashMap<>();
                res.put("consumed", true);
                res.put("customerId", customerId);
                res.put("sensorCode", sensorCode);
                res.put("sessionId", debit.getReferenceId());
                res.put("remainingCredits", after);
                return res;
            }
        } finally {
            if (acquiredRedisLock) {
                releaseWalletRedisLock(lockKey, lockToken);
            }
        }
    }

    private boolean acquireWalletRedisLock(String lockKey, String lockToken) {
        if (redisTemplate == null) {
            return false;
        }
        for (int attempt = 0; attempt < 3; attempt++) {
            try {
                Boolean ok = redisTemplate.opsForValue().setIfAbsent(lockKey, lockToken, WALLET_LOCK_TTL);
                if (Boolean.TRUE.equals(ok)) {
                    return true;
                }
                if (attempt < 2) {
                    Thread.sleep(50L);
                }
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                return false;
            } catch (Exception ex) {
                log.warn("Redis wallet lock unavailable, falling back to local monitor: {}", ex.getMessage());
                return true;
            }
        }
        return false;
    }

    private void releaseWalletRedisLock(String lockKey, String lockToken) {
        if (redisTemplate == null) {
            return;
        }
        try {
            redisTemplate.execute(UNLOCK_SCRIPT, Collections.singletonList(lockKey), lockToken);
        } catch (Exception ex) {
            log.debug("Redis wallet lock release skipped: {}", ex.getMessage());
        }
    }

    public Optional<OrderEntity> getOrderByCode(String orderCode) {
        return orderRepository.findByOrderCode(orderCode);
    }

    public List<OrderEntity> listOrdersByCustomer(String customerId) {
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
    }

    private String normalizeGateway(String gateway) {
        String g = gateway != null ? gateway.trim().toUpperCase() : "MOMO";
        if (!"MOMO".equals(g) && !"STRIPE".equals(g)) {
            throw new IllegalArgumentException("Cổng thanh toán không hợp lệ (chỉ hỗ trợ MOMO hoặc STRIPE).");
        }
        return g;
    }

    private String generateUniqueShortCode() {
        for (int attempt = 0; attempt < 20; attempt++) {
            // Move on to 6 digits when 4-digit codes are nearly used up
            String code = String.valueOf(attempt < 10 ? 1000 + secureRandom.nextInt(9000) : 100000 + secureRandom.nextInt(900000));
            String sensorCode = "SN-INS-2026-" + code;
            if (!deviceRepository.existsBySensorCode(sensorCode) && !manufacturedRepository.existsById(sensorCode)) {
                return code;
            }
        }
        throw new IllegalStateException("Không tạo được mã thiết bị mới. Vui lòng thử lại.");
    }
}
