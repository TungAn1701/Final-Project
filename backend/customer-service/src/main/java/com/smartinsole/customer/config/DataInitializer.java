package com.smartinsole.customer.config;

import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.FootstepMeasurementEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.entity.UserEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.repository.FootstepMeasurementRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Configuration
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class DataInitializer {

    @Bean
    public CommandLineRunner seedInitialData(
            CustomerRepository customerRepository,
            UserRepository userRepository,
            GaitSessionRepository sessionRepository,
            FootstepMeasurementRepository footstepRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.demo-account-password:}") String demoPassword
    ) {
        return args -> {
            // 1. Seed initial clinical patient records if empty
            if (customerRepository.count() == 0) {
                List<CustomerEntity> initialPatients = List.of(
                        CustomerEntity.builder()
                                .id("CUST-8801")
                                .fullName("Lê Hoàng Nam")
                                .phoneNumber("0903 124 567")
                                .email("nam.le@example.com")
                                .age(28)
                                .gender("male")
                                .shoeSizeEu(42.0)
                                .weightKg(74.0)
                                .heightCm(175.0)
                                .address("Q. Cầu Giấy, Hà Nội")
                                .medicalNotes("Bàn chân bẹt độ II (Flexible Flatfoot); Đau vòm gan chân sau khi chạy bộ.")
                                .build(),
                        CustomerEntity.builder()
                                .id("CUST-8802")
                                .fullName("Trần Thị Thu Hà")
                                .phoneNumber("0988 765 432")
                                .email("thuha.tran@example.com")
                                .age(45)
                                .gender("female")
                                .shoeSizeEu(37.5)
                                .weightKg(58.0)
                                .heightCm(160.0)
                                .address("Q. Đống Đa, Hà Nội")
                                .medicalNotes("Viêm cân gan chân mạn tính (Plantar Fasciitis); Gai gót chân trái.")
                                .build(),
                        CustomerEntity.builder()
                                .id("CUST-8803")
                                .fullName("Nguyễn Văn Minh")
                                .phoneNumber("0912 345 890")
                                .email("minh.nguyen@example.com")
                                .age(62)
                                .gender("male")
                                .shoeSizeEu(41.0)
                                .weightKg(78.0)
                                .heightCm(168.0)
                                .address("Q. Hải Châu, Đà Nẵng")
                                .medicalNotes("Bàn chân đái tháo đường Type 2; Mất cảm giác ngoại biên nhẹ, áp lực gót chân tăng cao.")
                                .build(),
                        CustomerEntity.builder()
                                .id("CUST-8804")
                                .fullName("Phạm Quỳnh Anh")
                                .phoneNumber("0977 112 233")
                                .email("quynhanh.p@example.com")
                                .age(21)
                                .gender("female")
                                .shoeSizeEu(36.5)
                                .weightKg(49.0)
                                .heightCm(158.0)
                                .address("Q. 1, TP. Hồ Chí Minh")
                                .medicalNotes("Lệch gót ngoài (Overpronation); Mỏi cổ chân khi đứng lâu.")
                                .build()
                );
                customerRepository.saveAll(initialPatients);
            }

            // 2. Seed initial Strategy 1-3-1-1 ML-analyzed demo sessions if empty
            if (sessionRepository.count() == 0) {
                customerRepository.findById("CUST-8801").ifPresent(nam -> {
                    GaitSessionEntity s1 = GaitSessionEntity.builder()
                            .id("SESS-2026-001")
                            .customer(nam)
                            .deviceMac("E4:65:B8:1A:2B:3C")
                            .activityType("walking")
                            .stepCount(3)
                            .validStepCount(3)
                            .status("COMPLETED")
                            .sensorLayout(SensorConstants.SENSOR_LAYOUT_NAME)
                            .dataSource("SIMULATED")
                            .analysisStatus("ANALYZED")
                            .archClass(2)
                            .archLabel("Bàn chân bẹt (Pes Planus)")
                            .archIndexPredicted(0.304)
                            .probHighArch(0.03)
                            .probNormalArch(0.11)
                            .probFlatFoot(0.86)
                            .flatFootBinaryProb(0.88)
                            .flatFootScreening(true)
                            .cadArchHeightMm(18.3)
                            .cadHeelWedgeDeg(5.46)
                            .cadHeelCupDepthMm(13.24)
                            .cadMetaDomeMm(0.07)
                            .cadShoreArchA(69.6)
                            .cadShoreHeelA(49.7)
                            .cadShoreForeA(41.9)
                            .notes("Phiên đo 1-3-1-1 Tam giác Chân Phải • Thiết bị #8801 (EU 42)")
                            .startTime(LocalDateTime.now().minusDays(2))
                            .endTime(LocalDateTime.now().minusDays(2).plusMinutes(4))
                            .build();
                    sessionRepository.save(s1);

                    footstepRepository.save(FootstepMeasurementEntity.builder()
                            .id(UUID.randomUUID().toString())
                            .session(s1)
                            .stepNumber(1)
                            .footSide("right")
                            .durationMs(640.0)
                            .sampleCount(32)
                            .peakPressureP0(168.5)
                            .peakPressureP1(94.2)
                            .peakPressureP2(21.4)
                            .peakPressureP3(22.8)
                            .peakPressureP4(20.6)
                            .peakPressureP5(53.4)
                            .avgTotalPressure(142.0)
                            .analysisStatus("ANALYZED")
                            .validStep(true)
                            .validConfidence(0.97)
                            .archClass(2)
                            .archLabel("Bàn chân bẹt (Pes Planus)")
                            .probHighArch(0.03)
                            .probNormalArch(0.11)
                            .probFlatFoot(0.86)
                            .flatFootBinaryProb(0.88)
                            .flatFootScreening(true)
                            .archIndexPredicted(0.304)
                            .cadArchHeightMm(18.3)
                            .cadHeelWedgeDeg(5.46)
                            .cadHeelCupDepthMm(13.24)
                            .cadMetaDomeMm(0.07)
                            .cadShoreArchA(69.6)
                            .cadShoreHeelA(49.7)
                            .cadShoreForeA(41.9)
                            .build());

                    GaitSessionEntity s2 = GaitSessionEntity.builder()
                            .id("SESS-2026-002")
                            .customer(nam)
                            .deviceMac("E4:65:B8:1A:9F:05")
                            .activityType("walking")
                            .stepCount(3)
                            .validStepCount(3)
                            .status("COMPLETED")
                            .sensorLayout(SensorConstants.SENSOR_LAYOUT_NAME)
                            .dataSource("SIMULATED")
                            .analysisStatus("ANALYZED")
                            .archClass(1)
                            .archLabel("Vòm bàn chân bình thường (Normal Arch)")
                            .archIndexPredicted(0.238)
                            .probHighArch(0.09)
                            .probNormalArch(0.79)
                            .probFlatFoot(0.12)
                            .flatFootBinaryProb(0.21)
                            .flatFootScreening(false)
                            .cadArchHeightMm(12.98)
                            .cadHeelWedgeDeg(3.34)
                            .cadHeelCupDepthMm(13.11)
                            .cadMetaDomeMm(0.02)
                            .cadShoreArchA(59.1)
                            .cadShoreHeelA(48.6)
                            .cadShoreForeA(41.1)
                            .notes("Phiên kiểm tra lại sau chỉnh hình • Thiết bị #8905 (Sơ đồ 1-3-1-1)")
                            .startTime(LocalDateTime.now().minusDays(1))
                            .endTime(LocalDateTime.now().minusDays(1).plusMinutes(3))
                            .build();
                    sessionRepository.save(s2);

                    footstepRepository.save(FootstepMeasurementEntity.builder()
                            .id(UUID.randomUUID().toString())
                            .session(s2)
                            .stepNumber(1)
                            .footSide("right")
                            .durationMs(620.0)
                            .sampleCount(31)
                            .peakPressureP0(170.2)
                            .peakPressureP1(96.0)
                            .peakPressureP2(19.1)
                            .peakPressureP3(4.9)
                            .peakPressureP4(11.8)
                            .peakPressureP5(20.6)
                            .avgTotalPressure(128.4)
                            .analysisStatus("ANALYZED")
                            .validStep(true)
                            .validConfidence(0.98)
                            .archClass(1)
                            .archLabel("Vòm bàn chân bình thường (Normal Arch)")
                            .probHighArch(0.09)
                            .probNormalArch(0.79)
                            .probFlatFoot(0.12)
                            .flatFootBinaryProb(0.21)
                            .flatFootScreening(false)
                            .archIndexPredicted(0.238)
                            .cadArchHeightMm(12.98)
                            .cadHeelWedgeDeg(3.34)
                            .cadHeelCupDepthMm(13.11)
                            .cadMetaDomeMm(0.02)
                            .cadShoreArchA(59.1)
                            .cadShoreHeelA(48.6)
                            .cadShoreForeA(41.1)
                            .build());
                });
            }

            if (demoPassword.length() < 8) {
                log.warn("DEMO_ACCOUNT_PASSWORD is missing or shorter than 8 characters: demo accounts were not created");
                return;
            }
            // 3. Seed default system accounts with BCrypt-hashed passwords (min 8 chars)
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "admin",
                    demoPassword,
                    "ADMIN",
                    "Quản trị viên Hệ thống (Admin)",
                    null
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "dr_nguyen",
                    demoPassword,
                    "CLINICIAN",
                    "BS. Nguyễn Văn An",
                    null
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "tech_tran",
                    demoPassword,
                    "TECHNICIAN",
                    "KTV. Trần Quốc Bảo",
                    null
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "patient_le",
                    demoPassword,
                    "CUSTOMER",
                    "Khách hàng: Lê Hoàng Nam",
                    "CUST-8801"
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "customer",
                    demoPassword,
                    "CUSTOMER",
                    "Khách hàng: Lê Hoàng Nam",
                    "CUST-8801"
            );
        };
    }

    private void seedAccountIfMissing(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            String username,
            String rawPassword,
            String role,
            String displayName,
            String customerId
    ) {
        if (!userRepository.existsByUsernameIgnoreCase(username)) {
            UserEntity user = UserEntity.builder()
                    .id(UUID.randomUUID().toString())
                    .username(username)
                    .passwordHash(passwordEncoder.encode(rawPassword))
                    .role(role)
                    .displayName(displayName)
                    .customerId(customerId)
                    .build();
            userRepository.save(user);
        }
    }
}
