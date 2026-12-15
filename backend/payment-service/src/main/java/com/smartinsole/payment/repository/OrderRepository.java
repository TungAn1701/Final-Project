package com.smartinsole.payment.repository;

import com.smartinsole.payment.entity.OrderEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<OrderEntity, String> {
    Optional<OrderEntity> findByOrderCode(String orderCode);
    List<OrderEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
}
