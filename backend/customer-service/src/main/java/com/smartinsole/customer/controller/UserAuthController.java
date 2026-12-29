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
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/v1/users/auth")
public class UserAuthController {

    public static final int MIN_PASSWORD_LENGTH = 8;
    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-zA-Z0-9._-]{3,40}$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^0\\d{9}$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$");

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
    @Builder
    public static class RegisterCustomerRequest {
        private String fullName;
        private String username;
        private String contact; // 10-digit VN phone number or email address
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
     * Standard self-service customer registration (replaces legacy patient activation).
     * Atomically creates both CustomerEntity and UserEntity with BCrypt password hash.
     */
    @Transactional
    @PostMapping("/register")
    public ResponseEntity<?> registerCustomerAccount(@RequestBody RegisterCustomerRequest req) {
        if (req == null || isBlank(req.getFullName()) || isBlank(req.getUsername())
                || isBlank(req.getContact()) || isBlank(req.getPassword())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Vui lòng nhập đầy đủ họ tên, tên đăng nhập, liên hệ và mật khẩu."));
        }

        String fullName = req.getFullName().trim();
        String username = req.getUsername().trim();
        String contact = req.getContact().trim();
        String rawPassword = req.getPassword();

        if (!USERNAME_PATTERN.matcher(username).matches()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Tên đăng nhập chỉ gồm 3–40 ký tự chữ, số hoặc '.', '_', '-'."));
        }

        boolean isPhone = PHONE_PATTERN.matcher(contact).matches();
        boolean isEmail = EMAIL_PATTERN.matcher(contact).matches();
        if (!isPhone && !isEmail) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Thông tin liên hệ phải là Số điện thoại 10 chữ số (bắt đầu bằng 0) hoặc Email hợp lệ."));
        }

        if (!isStrongPassword(rawPassword)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Mật khẩu phải dài tối thiểu 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số."));
        }

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên khác."));
        }

        // Only an existing login account blocks sign-up. A profile created by the clinic does not, and it is
        // not linked here either: the contact is unverified, so linking would expose that person's medical data.
        if (userRepository.existsAccountByContact(contact)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", isPhone
                            ? "Số điện thoại này đã được đăng ký tài khoản."
                            : "Địa chỉ Email này đã được đăng ký tài khoản."));
        }

        String customerId = "CUST-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        CustomerEntity customer = CustomerEntity.builder()
                .id(customerId)
                .fullName(fullName)
                .phoneNumber(isPhone ? contact : null)
                .email(isEmail ? contact : null)
                .age(25)
                .gender("Chưa cập nhật")
                .shoeSizeEu(40.0)
                .weightKg(65.0)
                .heightCm(170.0)
                .build();
        CustomerEntity savedCustomer = customerRepository.save(customer);

        UserEntity createdUser = UserEntity.builder()
                .id(UUID.randomUUID().toString())
                .username(username)
                .passwordHash(passwordEncoder.encode(rawPassword))
                .role("CUSTOMER")
                .displayName(fullName)
                .customerId(savedCustomer.getId())
                .build();
        UserEntity savedUser = userRepository.save(createdUser);

        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(savedUser));
    }

    public static boolean isStrongPassword(String password) {
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            return false;
        }
        boolean hasUpper = false;
        boolean hasLower = false;
        boolean hasDigit = false;
        for (char c : password.toCharArray()) {
            if (Character.isUpperCase(c)) hasUpper = true;
            else if (Character.isLowerCase(c)) hasLower = true;
            else if (Character.isDigit(c)) hasDigit = true;
        }
        return hasUpper && hasLower && hasDigit;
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
