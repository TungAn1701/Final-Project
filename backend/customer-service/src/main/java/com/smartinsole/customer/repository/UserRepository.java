package com.smartinsole.customer.repository;

import com.smartinsole.customer.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<UserEntity, String> {

    Optional<UserEntity> findByUsernameIgnoreCase(String username);

    Optional<UserEntity> findByCustomerId(String customerId);

    boolean existsByUsernameIgnoreCase(String username);
}
