package com.smartinsole.payment.repository;

import com.smartinsole.payment.entity.PaymentTransactionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PaymentTransactionRepository extends JpaRepository<PaymentTransactionEntity, String> {
    Optional<PaymentTransactionEntity> findByOrderCode(String orderCode);
    Optional<PaymentTransactionEntity> findByRequestId(String requestId);
}
