package com.smartinsole.payment.service;

import com.smartinsole.payment.entity.CustomerDeviceEntity;
import com.smartinsole.payment.entity.OrderEntity;
import com.smartinsole.payment.entity.PaymentTransactionEntity;
import com.smartinsole.payment.entity.ScanCreditLedgerEntity;
import com.smartinsole.payment.repository.CustomerDeviceRepository;
import com.smartinsole.payment.repository.ManufacturedDeviceRepository;
import com.smartinsole.payment.repository.OrderRepository;
import com.smartinsole.payment.repository.PaymentTransactionRepository;
import com.smartinsole.payment.repository.ScanCreditLedgerRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.script.RedisScript;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentOrderServiceTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private PaymentTransactionRepository txRepository;
    @Mock
    private CustomerDeviceRepository deviceRepository;
    @Mock
    private ScanCreditLedgerRepository ledgerRepository;

    @Mock
    private ManufacturedDeviceRepository manufacturedRepository;

    private MoMoSignatureService momoSignatureService;
    private PaymentOrderService service;

    @BeforeEach
    void setUp() {
        momoSignatureService = new MoMoSignatureService("MOMOSOLESENSE2026", "F8BBA842ECF85", "K951B6PE1waDMi640xX08PD3vg6EkVlz");
        service = new PaymentOrderService(
                orderRepository, txRepository, deviceRepository, ledgerRepository, manufacturedRepository, momoSignatureService
        );
    }

    @Test
    @DisplayName("Create device order calculates amount, bonus credits and signs MoMo HMAC")
    void testCreateDeviceOrderMoMo() {
        when(orderRepository.save(any(OrderEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(txRepository.save(any(PaymentTransactionEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        PaymentOrderService.CreateDeviceOrderRequest req = PaymentOrderService.CreateDeviceOrderRequest.builder()
                .deviceSize("M")
                .quantity(2)
                .gateway("MOMO")
                .recipientName("Lê Hoàng Nam")
                .phoneNumber("0912345678")
                .shippingAddress("123 Giải Phóng, Hà Nội")
                .build();

        PaymentOrderService.OrderInitResponse resp = service.createDeviceOrder("CUST-8801", req);
        assertNotNull(resp.getOrder());
        assertEquals(3_780_000L, resp.getOrder().getAmountVnd());
        assertEquals(10, resp.getOrder().getBonusCredits());
        assertEquals("PENDING", resp.getOrder().getStatus());
        assertNotNull(resp.getSignature());
        assertEquals(64, resp.getSignature().length());
        assertTrue(resp.getQrCodeUrl().contains("momo://app"));
    }

    @Test
    @DisplayName("Create device order rejects invalid phone number or size")
    void testCreateDeviceOrderValidation() {
        PaymentOrderService.CreateDeviceOrderRequest badPhone = PaymentOrderService.CreateDeviceOrderRequest.builder()
                .deviceSize("M")
                .quantity(1)
                .gateway("MOMO")
                .recipientName("Nam")
                .phoneNumber("12345")
                .shippingAddress("123 Giải Phóng, Hà Nội")
                .build();
        assertThrows(IllegalArgumentException.class, () -> service.createDeviceOrder("CUST-8801", badPhone));

        PaymentOrderService.CreateDeviceOrderRequest badSize = PaymentOrderService.CreateDeviceOrderRequest.builder()
                .deviceSize("XXL")
                .quantity(1)
                .gateway("STRIPE")
                .recipientName("Nam")
                .phoneNumber("0912345678")
                .shippingAddress("123 Giải Phóng, Hà Nội")
                .build();
        assertThrows(IllegalArgumentException.class, () -> service.createDeviceOrder("CUST-8801", badSize));
    }

    @Test
    @DisplayName("Valid MoMo IPN fulfills device order once and ignores duplicate IPN (idempotency)")
    void testMoMoIpnFulfillmentAndIdempotency() {
        OrderEntity order = OrderEntity.builder()
                .id("ord-1")
                .orderCode("TB112233")
                .customerId("CUST-8801")
                .orderType("DEVICE")
                .deviceSize("M")
                .quantity(1)
                .bonusCredits(5)
                .amountVnd(1_890_000L)
                .gateway("MOMO")
                .status("PENDING")
                .build();

        when(orderRepository.findByOrderCodeForUpdate("TB112233")).thenReturn(Optional.of(order));
        when(orderRepository.save(any(OrderEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(txRepository.findByOrderCode("TB112233")).thenReturn(Optional.empty());
        when(deviceRepository.existsBySensorCode(anyString())).thenReturn(false);
        when(deviceRepository.save(any(CustomerDeviceEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ledgerRepository.save(any(ScanCreditLedgerEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ledgerRepository.sumCreditsByCustomerId("CUST-8801")).thenReturn(7);

        long now = 1700000000000L;
        String sig = momoSignatureService.signIpnPayload(
                1_890_000L, "", "Successful.", "TB112233", "Order",
                "momo_wallet", "qr", "REQ-1", now, 0, "MOMO-TX-1"
        );
        PaymentOrderService.MoMoIpnRequest ipn = PaymentOrderService.MoMoIpnRequest.builder()
                .partnerCode("MOMOSOLESENSE2026")
                .orderId("TB112233")
                .requestId("REQ-1")
                .amount(1_890_000L)
                .orderInfo("Order")
                .orderType("momo_wallet")
                .payType("qr")
                .transId("MOMO-TX-1")
                .resultCode(0)
                .message("Successful.")
                .responseTime(now)
                .extraData("")
                .signature(sig)
                .build();

        // First IPN -> issues 1 device & adds 5 credits
        PaymentOrderService.PaymentFulfillmentResponse first = service.handleMoMoIpn(ipn);
        assertFalse(first.isAlreadyProcessed());
        assertEquals("PAID", first.getOrder().getStatus());
        assertEquals(1, first.getNewlyIssuedDevices().size());
        assertEquals(5, first.getCreditsAdded());

        // Duplicate IPN -> idempotent, does NOT double issue
        PaymentOrderService.PaymentFulfillmentResponse duplicate = service.handleMoMoIpn(ipn);
        assertTrue(duplicate.isAlreadyProcessed());
        assertEquals(0, duplicate.getCreditsAdded());
        verify(deviceRepository, times(1)).save(any(CustomerDeviceEntity.class));
        verify(ledgerRepository, times(1)).save(any(ScanCreditLedgerEntity.class));
    }

    @Test
    @DisplayName("MoMo IPN with invalid HMAC signature is rejected with SecurityException")
    void testMoMoIpnRejectsForgedSignature() {
        PaymentOrderService.MoMoIpnRequest forged = PaymentOrderService.MoMoIpnRequest.builder()
                .orderId("TB112233")
                .requestId("REQ-1")
                .amount(1_890_000L)
                .resultCode(0)
                .signature("deadbeef_forged_signature")
                .build();
        assertThrows(SecurityException.class, () -> service.handleMoMoIpn(forged));
    }

    @Test
    @DisplayName("Consume scan credit decrements ledger and throws when balance is 0")
    void testConsumeScanCredit() {
        when(ledgerRepository.sumCreditsByCustomerId("CUST-8801")).thenReturn(2);
        when(ledgerRepository.save(any(ScanCreditLedgerEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = service.consumeScanCredit("CUST-8801", "SN-INS-2026-8801", "SESS-100");
        assertEquals(true, res.get("consumed"));
        assertEquals(1, res.get("remainingCredits"));

        when(ledgerRepository.sumCreditsByCustomerId("CUST-EMPTY")).thenReturn(0);
        assertThrows(IllegalStateException.class,
                () -> service.consumeScanCredit("CUST-EMPTY", "SN-INS-2026-8801", "SESS-101"));
    }

    @Test
    @DisplayName("Manual serial activation binds device once and blocks hijacking by another customer")
    void testActivateDeviceBySerial() {
        when(deviceRepository.findBySensorCode("SN-INS-2026-9012")).thenReturn(Optional.empty());
        when(deviceRepository.save(any(CustomerDeviceEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        // Never manufactured -> rejected
        assertThrows(IllegalArgumentException.class,
                () -> service.activateDeviceBySerial("CUST-8801", "9012", "L", null));

        when(manufacturedRepository.existsById("SN-INS-2026-9012")).thenReturn(true);
        var created = service.activateDeviceBySerial("CUST-8801", "9012", "L", null);
        assertEquals(true, created.get("activated"));
        assertEquals(false, created.get("alreadyLinked"));
        CustomerDeviceEntity savedDevice = (CustomerDeviceEntity) created.get("device");
        assertEquals("SN-INS-2026-9012", savedDevice.getSensorCode());
        assertEquals("L", savedDevice.getDeviceSize());

        when(deviceRepository.findBySensorCode("SN-INS-2026-9012")).thenReturn(Optional.of(savedDevice));
        var sameOwner = service.activateDeviceBySerial("CUST-8801", "SN-INS-2026-9012", "L", null);
        assertEquals(true, sameOwner.get("alreadyLinked"));

        assertThrows(IllegalStateException.class,
                () -> service.activateDeviceBySerial("CUST-8802", "SN-INS-2026-9012", "M", null));

        assertThrows(IllegalArgumentException.class,
                () -> service.activateDeviceBySerial("CUST-8801", "bad!", "M", null));
    }

    @Test
    @DisplayName("Consume scan credit uses Redis distributed lock and rejects concurrent contention")
    @SuppressWarnings("unchecked")
    void testConsumeScanCreditRedisLock() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(valueOps);

        PaymentOrderService lockedService = new PaymentOrderService(
                orderRepository, txRepository, deviceRepository, ledgerRepository, manufacturedRepository, momoSignatureService, redis
        );

        // Lock acquired -> consumes credit and executes atomic Lua unlock
        when(valueOps.setIfAbsent(eq("lock:wallet:CUST-8801"), anyString(), any(Duration.class))).thenReturn(true);
        when(ledgerRepository.sumCreditsByCustomerId("CUST-8801")).thenReturn(3);
        when(ledgerRepository.save(any(ScanCreditLedgerEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = lockedService.consumeScanCredit("CUST-8801", "SN-INS-2026-8801", "SESS-LOCK-1");
        assertEquals(true, res.get("consumed"));
        assertEquals(2, res.get("remainingCredits"));
        verify(redis, times(1)).execute(any(RedisScript.class), eq(List.of("lock:wallet:CUST-8801")), anyString());

        // Contended lock -> rejects with IllegalStateException without touching ledger
        when(valueOps.setIfAbsent(eq("lock:wallet:CUST-BUSY"), anyString(), any(Duration.class))).thenReturn(false);
        assertThrows(IllegalStateException.class,
                () -> lockedService.consumeScanCredit("CUST-BUSY", "SN-INS-2026-8801", "SESS-LOCK-2"));
        verify(ledgerRepository, never()).sumCreditsByCustomerId("CUST-BUSY");
    }

    private static OrderEntity pendingOrder(String gateway) {
        return OrderEntity.builder()
                .id("ord-9").orderCode("TB999999").customerId("CUST-8801").orderType("DEVICE")
                .deviceSize("M").quantity(2).amountVnd(3_780_000L).gateway(gateway).status("PENDING")
                .build();
    }

    private static StripeCheckoutClient.Session session(String id, String status, String payment, long amount) {
        return new StripeCheckoutClient.Session(
                id, "https://checkout.stripe.com/x", status, payment, "TB999999", amount, "vnd", "pi_1");
    }

    private PaymentOrderService stripeService(StripeCheckoutClient stripe) {
        return new PaymentOrderService(orderRepository, txRepository, deviceRepository, ledgerRepository,
                manufacturedRepository, momoSignatureService, null, stripe);
    }

    @Test
    @DisplayName("Stripe order is settled only after Stripe says paid, and devices are issued once")
    void testStripeCheckoutAndVerify() {
        OrderEntity order = pendingOrder("MOMO");
        PaymentTransactionEntity tx = PaymentTransactionEntity.builder().orderCode("TB999999").build();
        StripeCheckoutClient stripe = mock(StripeCheckoutClient.class);
        when(orderRepository.findByOrderCodeForUpdate("TB999999")).thenReturn(Optional.of(order));
        when(txRepository.findByOrderCode("TB999999")).thenReturn(Optional.of(tx));
        when(stripe.createSession(eq("TB999999"), eq(3_780_000L), anyString(), anyString()))
                .thenReturn(session("cs_1", "open", "unpaid", 3_780_000L));
        PaymentOrderService svc = stripeService(stripe);

        assertThrows(SecurityException.class, () -> svc.startStripeCheckout("TB999999", "CUST-OTHER", false));
        var started = svc.startStripeCheckout("TB999999", "CUST-8801", false);
        assertEquals("https://checkout.stripe.com/x", started.getCheckoutUrl());
        assertEquals("STRIPE", order.getGateway());
        assertEquals("cs_1", tx.getGatewayTransId());

        // Still unpaid: nothing is issued, and the open page is reused
        when(stripe.retrieveSession("cs_1")).thenReturn(session("cs_1", "open", "unpaid", 3_780_000L));
        assertFalse(svc.verifyStripePayment("TB999999", "CUST-8801", false).isPaid());
        svc.startStripeCheckout("TB999999", "CUST-8801", false);
        verify(stripe, times(1)).createSession(anyString(), anyLong(), anyString(), anyString());
        verify(deviceRepository, never()).save(any());

        when(stripe.retrieveSession("cs_1")).thenReturn(session("cs_1", "complete", "paid", 3_780_000L));
        assertTrue(svc.verifyStripePayment("TB999999", "CUST-8801", false).isPaid());
        assertEquals("pi_1", tx.getGatewayTransId());
        svc.verifyStripePayment("TB999999", "CUST-8801", false);
        verify(deviceRepository, times(2)).save(any(CustomerDeviceEntity.class));
    }

    @Test
    @DisplayName("Stripe payment with a different amount never settles the order")
    void testStripeAmountMismatch() {
        OrderEntity order = pendingOrder("STRIPE");
        StripeCheckoutClient stripe = mock(StripeCheckoutClient.class);
        when(orderRepository.findByOrderCodeForUpdate("TB999999")).thenReturn(Optional.of(order));
        when(stripe.parseWebhook("body", "sig")).thenReturn(session("cs_1", "complete", "paid", 1_000L));

        assertThrows(SecurityException.class, () -> stripeService(stripe).handleStripeWebhook("body", "sig"));
        assertEquals("PENDING", order.getStatus());
        verify(deviceRepository, never()).save(any());
    }

    @Test
    @DisplayName("Stripe orders cannot be confirmed through the simulated payment endpoint")
    void testSandboxConfirmRejectsStripeOrder() {
        when(orderRepository.findByOrderCodeForUpdate("TB999999")).thenReturn(Optional.of(pendingOrder("STRIPE")));
        assertThrows(IllegalStateException.class, () -> service.confirmSandboxPayment("TB999999", "CUST-8801", false));
    }
}
