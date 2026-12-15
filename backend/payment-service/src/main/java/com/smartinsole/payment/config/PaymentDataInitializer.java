package com.smartinsole.payment.config;

import com.smartinsole.payment.entity.CustomerDeviceEntity;
import com.smartinsole.payment.entity.ScanCreditLedgerEntity;
import com.smartinsole.payment.repository.CustomerDeviceRepository;
import com.smartinsole.payment.repository.ScanCreditLedgerRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Slf4j
@Component
public class PaymentDataInitializer implements CommandLineRunner {

    private final CustomerDeviceRepository deviceRepository;
    private final ScanCreditLedgerRepository ledgerRepository;

    public PaymentDataInitializer(
            CustomerDeviceRepository deviceRepository,
            ScanCreditLedgerRepository ledgerRepository
    ) {
        this.deviceRepository = deviceRepository;
        this.ledgerRepository = ledgerRepository;
    }

    @Override
    public void run(String... args) {
        try {
            if (!deviceRepository.existsBySensorCode("SN-INS-2026-8801")) {
                deviceRepository.save(CustomerDeviceEntity.builder()
                        .id(UUID.randomUUID().toString())
                        .customerId("CUST-8801")
                        .sensorCode("SN-INS-2026-8801")
                        .shortCode("8801")
                        .deviceLabel("Lót Giày Thể Thao")
                        .deviceSize("M")
                        .shoeSizeEu(42.0)
                        .orderCode("INIT-8801")
                        .status("ACTIVE")
                        .build());
                ledgerRepository.save(ScanCreditLedgerEntity.builder()
                        .id(UUID.randomUUID().toString())
                        .customerId("CUST-8801")
                        .delta(2)
                        .reason("ORDER_BONUS")
                        .referenceId("INIT-8801")
                        .sensorCode("SN-INS-2026-8801")
                        .build());
                log.info("Seeded default demo device & credits for CUST-8801");
            }
        } catch (Exception e) {
            log.debug("Payment seed skipped: {}", e.getMessage());
        }
    }
}
