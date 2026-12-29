package com.smartinsole.payment.config;

import com.smartinsole.payment.entity.CustomerDeviceEntity;
import com.smartinsole.payment.entity.ManufacturedDeviceEntity;
import com.smartinsole.payment.entity.ScanCreditLedgerEntity;
import com.smartinsole.payment.repository.CustomerDeviceRepository;
import com.smartinsole.payment.repository.ManufacturedDeviceRepository;
import com.smartinsole.payment.repository.ScanCreditLedgerRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

@Slf4j
@Component
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class PaymentDataInitializer implements CommandLineRunner {

    private final CustomerDeviceRepository deviceRepository;
    private final ScanCreditLedgerRepository ledgerRepository;
    private final ManufacturedDeviceRepository manufacturedRepository;

    public PaymentDataInitializer(
            CustomerDeviceRepository deviceRepository,
            ScanCreditLedgerRepository ledgerRepository,
            ManufacturedDeviceRepository manufacturedRepository
    ) {
        this.deviceRepository = deviceRepository;
        this.ledgerRepository = ledgerRepository;
        this.manufacturedRepository = manufacturedRepository;
    }

    @Override
    public void run(String... args) {
        try {
            // Serials used by the demo screens (8809 is the example shown in the activation form)
            for (String code : List.of("8801", "8802", "8803", "8804", "8809", "8905")) {
                String sensorCode = "SN-INS-2026-" + code;
                if (!manufacturedRepository.existsById(sensorCode)) {
                    manufacturedRepository.save(ManufacturedDeviceEntity.builder().sensorCode(sensorCode).build());
                }
            }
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
