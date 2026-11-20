package com.smartinsole.customer.repository;

import com.smartinsole.customer.entity.CustomerEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomerRepository extends JpaRepository<CustomerEntity, String> {

    Optional<CustomerEntity> findByEmail(String email);

    Optional<CustomerEntity> findByPhoneNumber(String phoneNumber);

    @Query("SELECT c FROM CustomerEntity c WHERE LOWER(c.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
           "OR LOWER(c.phoneNumber) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
           "OR LOWER(c.email) LIKE LOWER(CONCAT('%', :keyword, '%'))")
    List<CustomerEntity> searchCustomers(@Param("keyword") String keyword);

    @Query("SELECT c FROM CustomerEntity c WHERE LOWER(c.id) = LOWER(:identifier) " +
           "OR LOWER(c.email) = LOWER(:identifier) " +
           "OR c.phoneNumber = :identifier " +
           "OR REPLACE(REPLACE(c.phoneNumber, ' ', ''), '-', '') = :normalizedPhone")
    Optional<CustomerEntity> findByActivationIdentifier(
            @Param("identifier") String identifier,
            @Param("normalizedPhone") String normalizedPhone
    );
}
