package com.smartinsole.customer.controller;

import com.smartinsole.common.dto.CustomerDto;
import com.smartinsole.customer.entity.CustomerEntity;
import com.smartinsole.customer.entity.GaitSessionEntity;
import com.smartinsole.customer.repository.CustomerRepository;
import com.smartinsole.customer.repository.GaitSessionRepository;
import com.smartinsole.customer.repository.UserRepository;
import com.smartinsole.customer.service.CustomerCacheService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping
public class CustomerController {

    private final CustomerRepository customerRepository;
    private final CustomerCacheService cacheService;
    private final UserRepository userRepository;
    private final GaitSessionRepository sessionRepository;

    @Autowired
    public CustomerController(
            CustomerRepository customerRepository,
            @Autowired(required = false) CustomerCacheService cacheService,
            UserRepository userRepository,
            GaitSessionRepository sessionRepository
    ) {
        this.customerRepository = customerRepository;
        this.cacheService = cacheService;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
    }

    public CustomerController(CustomerRepository customerRepository, CustomerCacheService cacheService) {
        this(customerRepository, cacheService, null, null);
    }

    public CustomerController(CustomerRepository customerRepository) {
        this(customerRepository, null);
    }

    private CustomerDto toDto(CustomerEntity e) {
        return CustomerDto.builder()
                .id(e.getId())
                .fullName(e.getFullName())
                .email(e.getEmail())
                .phoneNumber(e.getPhoneNumber())
                .age(e.getAge())
                .gender(e.getGender())
                .shoeSizeEu(e.getShoeSizeEu())
                .weightKg(e.getWeightKg())
                .heightCm(e.getHeightCm())
                .address(e.getAddress())
                .medicalNotes(e.getMedicalNotes())
                .createdAt(e.getCreatedAt())
                .updatedAt(e.getUpdatedAt())
                .build();
    }

    private boolean hasRole(String role) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        String target = "ROLE_" + role.toUpperCase();
        return auth.getAuthorities().stream().anyMatch(a -> target.equals(a.getAuthority()));
    }

    private boolean isCustomerAccessDenied(String targetCustomerId) {
        if (!hasRole("CUSTOMER")) {
            return false;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Object details = auth != null ? auth.getDetails() : null;
        String ownCustomerId = details instanceof String ? (String) details : null;
        return ownCustomerId == null || !ownCustomerId.equals(targetCustomerId);
    }

    /** Same ranges as ai-service accepts; 0 means "not provided". */
    private static void validateBodyMetrics(CustomerDto dto) {
        requireRange(dto.getAge(), 1, 120, "Tuổi phải từ 1 đến 120.");
        requireRange(dto.getHeightCm(), 100, 230, "Chiều cao phải từ 100 đến 230 cm.");
        requireRange(dto.getWeightKg(), 20, 200, "Cân nặng phải từ 20 đến 200 kg.");
        requireRange(dto.getShoeSizeEu(), 28, 52, "Cỡ giày EU phải từ 28 đến 52.");
    }

    private static void requireRange(double value, double min, double max, String message) {
        if (value != 0 && !(value >= min && value <= max)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }

    // 1. Create Customer Profile
    @PostMapping({"/api/v1/customers", "/api/v1/patients"})
    public ResponseEntity<CustomerDto> createCustomer(@RequestBody CustomerDto dto) {
        if (hasRole("CUSTOMER")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (dto.getId() != null && !dto.getId().isBlank() && customerRepository.existsById(dto.getId())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
        if (dto.getFullName() == null || dto.getFullName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập họ tên khách hàng.");
        }
        validateBodyMetrics(dto);
        CustomerEntity entity = CustomerEntity.builder()
                .id(dto.getId() != null && !dto.getId().isBlank() ? dto.getId() : UUID.randomUUID().toString())
                .fullName(dto.getFullName())
                .email(dto.getEmail())
                .phoneNumber(dto.getPhoneNumber())
                .age(dto.getAge())
                .gender(dto.getGender() != null ? dto.getGender() : "other")
                .shoeSizeEu(dto.getShoeSizeEu() > 0 ? dto.getShoeSizeEu() : 40.0)
                .weightKg(dto.getWeightKg() > 0 ? dto.getWeightKg() : 65.0)
                .heightCm(dto.getHeightCm() > 0 ? dto.getHeightCm() : 170.0)
                .address(dto.getAddress())
                .medicalNotes(dto.getMedicalNotes())
                .build();

        CustomerEntity saved = customerRepository.save(entity);
        CustomerDto savedDto = toDto(saved);
        if (cacheService != null) {
            cacheService.cacheCustomer(savedDto);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(savedDto);
    }

    // 2. List & Search Customers
    @GetMapping({"/api/v1/customers", "/api/v1/patients"})
    public ResponseEntity<List<CustomerDto>> listCustomers(@RequestParam(required = false) String search) {
        if (hasRole("CUSTOMER")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        List<CustomerEntity> list;
        if (search != null && !search.trim().isEmpty()) {
            list = customerRepository.searchCustomers(search.trim());
        } else {
            list = customerRepository.findAll();
        }
        return ResponseEntity.ok(list.stream().map(this::toDto).collect(Collectors.toList()));
    }

    // 3. Get Customer by ID
    @GetMapping({"/api/v1/customers/{id}", "/api/v1/patients/{id}"})
    public ResponseEntity<CustomerDto> getCustomer(@PathVariable String id) {
        if (isCustomerAccessDenied(id)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (cacheService != null) {
            Optional<CustomerDto> cached = cacheService.getCachedCustomer(id);
            if (cached.isPresent()) {
                return ResponseEntity.ok(cached.get());
            }
        }
        return customerRepository.findById(id)
                .map(c -> {
                    CustomerDto dto = toDto(c);
                    if (cacheService != null) {
                        cacheService.cacheCustomer(dto);
                    }
                    return ResponseEntity.ok(dto);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // 4. Update Customer Profile (staff can update any; CUSTOMER can only update their own profile)
    @PutMapping({"/api/v1/customers/{id}", "/api/v1/patients/{id}"})
    public ResponseEntity<CustomerDto> updateCustomer(@PathVariable String id, @RequestBody CustomerDto dto) {
        if (isCustomerAccessDenied(id)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        validateBodyMetrics(dto);
        return customerRepository.findById(id).map(existing -> {
            if (dto.getFullName() != null) existing.setFullName(dto.getFullName());
            if (dto.getEmail() != null) existing.setEmail(dto.getEmail());
            if (dto.getPhoneNumber() != null) existing.setPhoneNumber(dto.getPhoneNumber());
            if (dto.getAge() > 0) existing.setAge(dto.getAge());
            if (dto.getGender() != null) existing.setGender(dto.getGender());
            if (dto.getShoeSizeEu() > 0) existing.setShoeSizeEu(dto.getShoeSizeEu());
            if (dto.getWeightKg() > 0) existing.setWeightKg(dto.getWeightKg());
            if (dto.getHeightCm() > 0) existing.setHeightCm(dto.getHeightCm());
            if (dto.getAddress() != null) existing.setAddress(dto.getAddress());
            if (dto.getMedicalNotes() != null) existing.setMedicalNotes(dto.getMedicalNotes());

            CustomerEntity updated = customerRepository.save(existing);
            CustomerDto updatedDto = toDto(updated);
            if (cacheService != null) {
                cacheService.cacheCustomer(updatedDto);
            }
            return ResponseEntity.ok(updatedDto);
        }).orElse(ResponseEntity.notFound().build());
    }

    // 5. Delete Customer
    @Transactional
    @DeleteMapping({"/api/v1/customers/{id}", "/api/v1/patients/{id}"})
    public ResponseEntity<Void> deleteCustomer(@PathVariable String id) {
        if (hasRole("CUSTOMER") || hasRole("TECHNICIAN")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (customerRepository.existsById(id)) {
            List<String> sessionIds = sessionRepository != null
                    ? sessionRepository.findByCustomerIdOrderByCreatedAtDesc(id).stream().map(GaitSessionEntity::getId).toList()
                    : List.of();
            // Remove linked logins too, otherwise a deleted customer could still sign in
            if (userRepository != null) {
                userRepository.deleteByCustomerId(id);
            }
            customerRepository.deleteById(id);
            if (cacheService != null) {
                cacheService.evictCustomer(id);
                sessionIds.forEach(cacheService::evictSession);
            }
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }
}
