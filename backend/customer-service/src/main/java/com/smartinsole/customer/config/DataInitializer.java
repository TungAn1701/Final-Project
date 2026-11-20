package com.smartinsole.customer.config;

import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.UserEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.UUID;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner seedInitialData(
            CustomerRepository customerRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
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

            // 2. Seed default system accounts with BCrypt-hashed passwords (min 8 chars)
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "admin",
                    "password123",
                    "ADMIN",
                    "Quản trị viên Hệ thống (Admin)",
                    null
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "dr_nguyen",
                    "password123",
                    "CLINICIAN",
                    "BS. Nguyễn Văn An",
                    null
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "tech_tran",
                    "password123",
                    "TECHNICIAN",
                    "KTV. Trần Quốc Bảo",
                    null
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "patient_le",
                    "password123",
                    "CUSTOMER",
                    "Khách hàng: Lê Hoàng Nam",
                    "CUST-8801"
            );
            seedAccountIfMissing(
                    userRepository,
                    passwordEncoder,
                    "customer",
                    "password123",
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
