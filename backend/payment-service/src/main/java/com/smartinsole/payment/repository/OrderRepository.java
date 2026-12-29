package com.smartinsole.payment.repository;

import com.smartinsole.payment.entity.OrderEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<OrderEntity, String> {
    Optional<OrderEntity> findByOrderCode(String orderCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM OrderEntity o WHERE o.orderCode = :orderCode")
    Optional<OrderEntity> findByOrderCodeForUpdate(@Param("orderCode") String orderCode);

    List<OrderEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
}
