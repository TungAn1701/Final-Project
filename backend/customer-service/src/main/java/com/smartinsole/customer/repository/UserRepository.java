package com.smartinsole.customer.repository;

import com.smartinsole.customer.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<UserEntity, String> {

    Optional<UserEntity> findByUsernameIgnoreCase(String username);

    Optional<UserEntity> findByCustomerId(String customerId);

    void deleteByCustomerId(String customerId);

    boolean existsByUsernameIgnoreCase(String username);

    /** True when a login account (not just a clinic profile) already uses this phone number or email. */
    @Query("SELECT COUNT(u) > 0 FROM UserEntity u, CustomerEntity c WHERE c.id = u.customerId " +
           "AND (c.phoneNumber = :contact OR LOWER(c.email) = LOWER(:contact))")
    boolean existsAccountByContact(@Param("contact") String contact);
}
