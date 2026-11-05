package com.smartinsole.customer.controller;

import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.UserEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.repository.UserRepository;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users/auth")
public class UserAuthController {

    public static final int MIN_PASSWORD_LENGTH = 8;

    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;

    public UserAuthController(
            UserRepository userRepository,
            CustomerRepository customerRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.customerRepository = customerRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class VerifyCredentialsRequest {
        private String username;
        private String password;
        private String role;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PatientActivationRequest {
        private String identifier; // Phone number or Customer ID (e.g. "0988 765 432" or "CUST-8802")
        private String username;
        private String password;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class VerifiedUserDto {
        private String id;
        private String username;
        private String role;
        private String displayName;
        private String customerId;
    }

    /**
     * Verify login credentials against BCrypt password hash stored in the database.
     */
    @PostMapping("/verify")
    public ResponseEntity<?> verifyCredentials(@RequestBody VerifyCredentialsRequest req) {
        if (req == null || isBlank(req.getUsername()) || isBlank(req.getPassword())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Vui lòng nhập đầy đủ tài khoản và mật khẩu."));
        }

        String username = req.getUsername().trim();
        String rawPassword = req.getPassword();

        if (rawPassword.length() < MIN_PASSWORD_LENGTH) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Mật khẩu phải có độ dài tối thiểu 8 ký tự."));
        }

        Optional<UserEntity> userOpt = userRepository.findByUsernameIgnoreCase(username);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Tài khoản hoặc mật khẩu không chính xác."));
        }

        UserEntity user = userOpt.get();
        if (!passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Tài khoản hoặc mật khẩu không chính xác."));
        }

        // Verify selected portal role matches user's assigned role
        if (!isBlank(req.getRole())) {
            String expectedRole = normalizeRole(req.getRole());
            if (!expectedRole.equalsIgnoreCase(user.getRole())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Tài khoản này không thuộc vai trò đã chọn."));
            }
        }

        return ResponseEntity.ok(toDto(user));
    }

    /**
     * Model 1: Activate / Register a Patient account by matching Phone Number or Patient ID
     * already created in the database by a Clinician or Technician.
     */
    @PostMapping("/register-patient")
    public ResponseEntity<?> registerPatientAccount(@RequestBody PatientActivationRequest req) {
        if (req == null || isBlank(req.getIdentifier()) || isBlank(req.getUsername()) || isBlank(req.getPassword())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Vui lòng nhập đầy đủ Số điện thoại/Mã bệnh nhân, tên đăng nhập và mật khẩu."));
        }

        String identifier = req.getIdentifier().trim();
        String username = req.getUsername().trim();
        String rawPassword = req.getPassword();

        if (username.length() < 3) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Tên đăng nhập phải có ít nhất 3 ký tự."));
        }

        if (rawPassword.length() < MIN_PASSWORD_LENGTH) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Mật khẩu phải có độ dài tối thiểu 8 ký tự."));
        }

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên khác."));
        }

        // Find pre-existing patient record added by Clinician or Technician
        Optional<CustomerEntity> matchedCustomer = findMatchingPatientRecord(identifier);
        if (matchedCustomer.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of(
                            "message",
                            "Không tìm thấy hồ sơ bệnh nhân với Số điện thoại hoặc Mã bệnh nhân này. Chỉ bệnh nhân đã được Bác sĩ hoặc Kỹ thuật viên thêm hồ sơ mới có thể kích hoạt tài khoản."
                    ));
        }

        CustomerEntity customer = matchedCustomer.get();

        // Check if this patient record already activated an account
        Optional<UserEntity> existingAccount = userRepository.findByCustomerId(customer.getId());
        if (existingAccount.isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "message",
                            "Hồ sơ bệnh nhân " + customer.getFullName() + " đã được kích hoạt với tài khoản '"
                                    + existingAccount.get().getUsername() + "'. Vui lòng chuyển sang tab Đăng nhập."
                    ));
        }

        // Hash password with BCrypt before persisting to DB
        UserEntity createdUser = UserEntity.builder()
                .id(UUID.randomUUID().toString())
                .username(username)
                .passwordHash(passwordEncoder.encode(rawPassword))
                .role("CUSTOMER")
                .displayName("Bệnh nhân: " + customer.getFullName())
                .customerId(customer.getId())
                .build();

        UserEntity saved = userRepository.save(createdUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(saved));
    }

    private Optional<CustomerEntity> findMatchingPatientRecord(String identifier) {
        String normalizedInputPhone = normalizePhone(identifier);

        return customerRepository.findAll().stream()
                .filter(c -> {
                    if (c.getId() != null && c.getId().equalsIgnoreCase(identifier)) {
                        return true;
                    }
                    if (c.getEmail() != null && c.getEmail().equalsIgnoreCase(identifier)) {
                        return true;
                    }
                    if (c.getPhoneNumber() != null && !normalizedInputPhone.isEmpty()) {
                        String dbPhone = normalizePhone(c.getPhoneNumber());
                        return dbPhone.equals(normalizedInputPhone);
                    }
                    return false;
                })
                .findFirst();
    }

    private String normalizePhone(String phone) {
        return phone == null ? "" : phone.replaceAll("[^0-9+]", "");
    }

    private String normalizeRole(String role) {
        String upper = role.trim().toUpperCase();
        return "PATIENT".equals(upper) ? "CUSTOMER" : upper;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private VerifiedUserDto toDto(UserEntity user) {
        return VerifiedUserDto.builder()
                .id(user.getId())
                .username(user.getUsername())
                .role(user.getRole())
                .displayName(user.getDisplayName())
                .customerId(user.getCustomerId())
                .build();
    }
}
