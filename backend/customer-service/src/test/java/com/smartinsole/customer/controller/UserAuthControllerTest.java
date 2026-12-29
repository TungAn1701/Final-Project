package com.smartinsole.customer.controller;

import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.UserEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserAuthControllerTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private CustomerRepository customerRepository;

    private PasswordEncoder passwordEncoder;
    private UserAuthController controller;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        controller = new UserAuthController(userRepository, customerRepository, passwordEncoder);
    }

    @Test
    @DisplayName("Self-service customer registration creates CustomerEntity and BCrypt UserEntity")
    void testRegisterCustomerSuccess() {
        when(userRepository.existsByUsernameIgnoreCase("nguyen_an")).thenReturn(false);
        when(userRepository.existsAccountByContact("0912345678")).thenReturn(false);
        when(customerRepository.save(any(CustomerEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.save(any(UserEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        UserAuthController.RegisterCustomerRequest req = UserAuthController.RegisterCustomerRequest.builder()
                .fullName("Nguyễn Văn An")
                .username("nguyen_an")
                .contact("0912345678")
                .password("SoleSense2026")
                .build();

        ResponseEntity<?> resp = controller.registerCustomerAccount(req);
        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertInstanceOf(UserAuthController.VerifiedUserDto.class, resp.getBody());
        UserAuthController.VerifiedUserDto dto = (UserAuthController.VerifiedUserDto) resp.getBody();
        assertEquals("nguyen_an", dto.getUsername());
        assertEquals("CUSTOMER", dto.getRole());
        assertNotNull(dto.getCustomerId());
        assertTrue(dto.getCustomerId().startsWith("CUST-"));
    }

    @Test
    @DisplayName("Registration rejects weak passwords, invalid contact, and duplicate usernames")
    void testRegisterValidationFailures() {
        UserAuthController.RegisterCustomerRequest weakPwd = UserAuthController.RegisterCustomerRequest.builder()
                .fullName("Test User")
                .username("test_user")
                .contact("0912345678")
                .password("alllowercase1")
                .build();
        assertEquals(HttpStatus.BAD_REQUEST, controller.registerCustomerAccount(weakPwd).getStatusCode());

        UserAuthController.RegisterCustomerRequest badContact = UserAuthController.RegisterCustomerRequest.builder()
                .fullName("Test User")
                .username("test_user")
                .contact("invalid-contact")
                .password("StrongPass123")
                .build();
        assertEquals(HttpStatus.BAD_REQUEST, controller.registerCustomerAccount(badContact).getStatusCode());

        when(userRepository.existsByUsernameIgnoreCase("taken_user")).thenReturn(true);
        UserAuthController.RegisterCustomerRequest duplicate = UserAuthController.RegisterCustomerRequest.builder()
                .fullName("Test User")
                .username("taken_user")
                .contact("user@example.com")
                .password("StrongPass123")
                .build();
        assertEquals(HttpStatus.CONFLICT, controller.registerCustomerAccount(duplicate).getStatusCode());

        when(userRepository.existsAccountByContact("used@example.com")).thenReturn(true);
        UserAuthController.RegisterCustomerRequest usedContact = UserAuthController.RegisterCustomerRequest.builder()
                .fullName("Test User")
                .username("new_user")
                .contact("used@example.com")
                .password("StrongPass123")
                .build();
        assertEquals(HttpStatus.CONFLICT, controller.registerCustomerAccount(usedContact).getStatusCode());
        verify(customerRepository, never()).save(any());
    }

    @Test
    @DisplayName("Verify credentials succeeds with valid BCrypt hash and blocks wrong password or role mismatch")
    void testVerifyCredentials() {
        UserEntity user = UserEntity.builder()
                .id("u-1")
                .username("patient_le")
                .passwordHash(passwordEncoder.encode("SoleSense2026"))
                .role("CUSTOMER")
                .displayName("Lê Hoàng Nam")
                .customerId("CUST-8801")
                .build();
        when(userRepository.findByUsernameIgnoreCase("patient_le")).thenReturn(Optional.of(user));

        ResponseEntity<?> ok = controller.verifyCredentials(
                new UserAuthController.VerifyCredentialsRequest("patient_le", "SoleSense2026", "CUSTOMER"));
        assertEquals(HttpStatus.OK, ok.getStatusCode());

        ResponseEntity<?> wrongPass = controller.verifyCredentials(
                new UserAuthController.VerifyCredentialsRequest("patient_le", "WrongPass999", "CUSTOMER"));
        assertEquals(HttpStatus.UNAUTHORIZED, wrongPass.getStatusCode());

        ResponseEntity<?> wrongRole = controller.verifyCredentials(
                new UserAuthController.VerifyCredentialsRequest("patient_le", "SoleSense2026", "ADMIN"));
        assertEquals(HttpStatus.FORBIDDEN, wrongRole.getStatusCode());
    }
}
