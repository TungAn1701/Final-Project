package com.smartinsole.customer.controller;

import com.smartinsole.common.dto.CustomerDto;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.service.CustomerCacheService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerControllerTest {

    @Mock
    private CustomerRepository customerRepository;

    private CustomerController controller;

    @BeforeEach
    void setUp() {
        controller = new CustomerController(customerRepository);
        SecurityContextHolder.clearContext();
    }

    private CustomerEntity createSampleEntity(String id, String name) {
        return CustomerEntity.builder()
                .id(id)
                .fullName(name)
                .email("test@example.com")
                .phoneNumber("0912345678")
                .age(28)
                .gender("male")
                .shoeSizeEu(42.0)
                .weightKg(70.0)
                .heightCm(175.0)
                .address("Hanoi")
                .medicalNotes("Flexible Flatfoot")
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();
    }

    @Test
    @DisplayName("Create customer profile successfully")
    void testCreateCustomer() {
        CustomerDto req = CustomerDto.builder()
                .fullName("Lê Hoàng Nam")
                .phoneNumber("0903124567")
                .email("nam.le@example.com")
                .age(28)
                .gender("male")
                .shoeSizeEu(42.0)
                .weightKg(74.0)
                .heightCm(175.0)
                .build();

        CustomerEntity saved = createSampleEntity("cust-123", "Lê Hoàng Nam");
        when(customerRepository.save(any(CustomerEntity.class))).thenReturn(saved);

        ResponseEntity<CustomerDto> resp = controller.createCustomer(req);

        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertNotNull(resp.getBody());
        assertEquals("cust-123", resp.getBody().getId());
        assertEquals("Lê Hoàng Nam", resp.getBody().getFullName());
    }

    @Test
    @DisplayName("List customers with and without keyword search")
    void testListCustomers() {
        CustomerEntity e1 = createSampleEntity("c1", "Nguyen Van A");
        CustomerEntity e2 = createSampleEntity("c2", "Tran Thi B");

        when(customerRepository.findAll()).thenReturn(List.of(e1, e2));
        ResponseEntity<List<CustomerDto>> allResp = controller.listCustomers(null);
        assertEquals(2, allResp.getBody().size());

        when(customerRepository.searchCustomers("Tran")).thenReturn(List.of(e2));
        ResponseEntity<List<CustomerDto>> searchResp = controller.listCustomers("Tran");
        assertEquals(1, searchResp.getBody().size());
        assertEquals("Tran Thi B", searchResp.getBody().get(0).getFullName());
    }

    @Test
    @DisplayName("Get customer by ID: found and not found")
    void testGetCustomer() {
        CustomerEntity e = createSampleEntity("c-found", "Hoang");
        when(customerRepository.findById("c-found")).thenReturn(Optional.of(e));
        when(customerRepository.findById("c-missing")).thenReturn(Optional.empty());

        ResponseEntity<CustomerDto> found = controller.getCustomer("c-found");
        assertEquals(HttpStatus.OK, found.getStatusCode());
        assertEquals("Hoang", found.getBody().getFullName());

        ResponseEntity<CustomerDto> notFound = controller.getCustomer("c-missing");
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
    }

    @Test
    @DisplayName("Update customer profile: found and not found")
    void testUpdateCustomer() {
        CustomerEntity existing = createSampleEntity("c-up", "Old Name");
        when(customerRepository.findById("c-up")).thenReturn(Optional.of(existing));
        when(customerRepository.save(any(CustomerEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        CustomerDto updateDto = CustomerDto.builder()
                .fullName("New Name")
                .weightKg(75.0)
                .build();

        ResponseEntity<CustomerDto> resp = controller.updateCustomer("c-up", updateDto);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("New Name", resp.getBody().getFullName());

        when(customerRepository.findById("c-unknown")).thenReturn(Optional.empty());
        ResponseEntity<CustomerDto> notFound = controller.updateCustomer("c-unknown", updateDto);
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
    }

    @Test
    @DisplayName("Body metrics outside the range ai-service accepts are rejected with 400")
    void testRejectsImpossibleBodyMetrics() {
        CustomerDto metres = CustomerDto.builder().heightCm(1.7).build();
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> controller.updateCustomer("c-up", metres));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertThrows(ResponseStatusException.class,
                () -> controller.createCustomer(CustomerDto.builder().fullName("A").age(900).build()));
    }

    @Test
    @DisplayName("Delete customer profile: exists and not exists")
    void testDeleteCustomer() {
        when(customerRepository.existsById("c-del")).thenReturn(true);
        doNothing().when(customerRepository).deleteById("c-del");

        ResponseEntity<Void> resp = controller.deleteCustomer("c-del");
        assertEquals(HttpStatus.NO_CONTENT, resp.getStatusCode());
        verify(customerRepository, times(1)).deleteById("c-del");

        when(customerRepository.existsById("c-none")).thenReturn(false);
        ResponseEntity<Void> notFound = controller.deleteCustomer("c-none");
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
    }

    @Test
    @DisplayName("Redis Cache-Aside: getCustomer returns cached DTO without hitting DB on cache hit")
    void testGetCustomerRedisCacheHit() {
        CustomerCacheService cacheService = mock(CustomerCacheService.class);
        CustomerController cachedController = new CustomerController(customerRepository, cacheService);

        CustomerDto cachedDto = CustomerDto.builder().id("c-cached").fullName("Cached Patient").build();
        when(cacheService.getCachedCustomer("c-cached")).thenReturn(Optional.of(cachedDto));

        ResponseEntity<CustomerDto> resp = cachedController.getCustomer("c-cached");
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("Cached Patient", resp.getBody().getFullName());
        verify(customerRepository, never()).findById("c-cached");
    }

    @Test
    @DisplayName("IDOR & Duplicate ID protection: CUSTOMER cannot access other patient's profile or overwrite existing ID")
    void testIdorAndDuplicateIdProtection() {
        // 1. Duplicate ID returns 409 CONFLICT
        when(customerRepository.existsById("CUST-8801")).thenReturn(true);
        CustomerDto duplicateDto = CustomerDto.builder().id("CUST-8801").fullName("Overwrite Attempt").build();
        assertEquals(HttpStatus.CONFLICT, controller.createCustomer(duplicateDto).getStatusCode());

        // 2. Authenticate as CUSTOMER with customerId = CUST-8801
        UsernamePasswordAuthenticationToken patientAuth = new UsernamePasswordAuthenticationToken(
                "patient_le", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_CUSTOMER"))
        );
        patientAuth.setDetails("CUST-8801");
        SecurityContextHolder.getContext().setAuthentication(patientAuth);

        // Accessing another patient CUST-8802 -> 403 FORBIDDEN
        assertEquals(HttpStatus.FORBIDDEN, controller.getCustomer("CUST-8802").getStatusCode());
        // Listing all customers -> 403 FORBIDDEN
        assertEquals(HttpStatus.FORBIDDEN, controller.listCustomers(null).getStatusCode());
        // Deleting customer -> 403 FORBIDDEN
        assertEquals(HttpStatus.FORBIDDEN, controller.deleteCustomer("CUST-8801").getStatusCode());

        // Accessing own profile CUST-8801 -> 200 OK
        when(customerRepository.findById("CUST-8801")).thenReturn(Optional.of(createSampleEntity("CUST-8801", "Lê Hoàng Nam")));
        assertEquals(HttpStatus.OK, controller.getCustomer("CUST-8801").getStatusCode());

        // Updating another patient CUST-8802 -> 403 FORBIDDEN
        CustomerDto selfUpdate = CustomerDto.builder().weightKg(72.5).heightCm(176.0).shoeSizeEu(42.5).build();
        assertEquals(HttpStatus.FORBIDDEN, controller.updateCustomer("CUST-8802", selfUpdate).getStatusCode());

        // Updating own biometric profile CUST-8801 -> 200 OK
        when(customerRepository.save(any(CustomerEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        ResponseEntity<CustomerDto> ownUpdateResp = controller.updateCustomer("CUST-8801", selfUpdate);
        assertEquals(HttpStatus.OK, ownUpdateResp.getStatusCode());
        assertEquals(72.5, ownUpdateResp.getBody().getWeightKg());
        assertEquals(176.0, ownUpdateResp.getBody().getHeightCm());
        assertEquals(42.5, ownUpdateResp.getBody().getShoeSizeEu());
        SecurityContextHolder.clearContext();
    }
}
