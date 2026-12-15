package com.smartinsole.payment.repository;

import com.smartinsole.payment.entity.ScanCreditLedgerEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ScanCreditLedgerRepository extends JpaRepository<ScanCreditLedgerEntity, String> {

    @Query("SELECT COALESCE(SUM(l.delta), 0) FROM ScanCreditLedgerEntity l WHERE l.customerId = :customerId")
    int sumCreditsByCustomerId(@Param("customerId") String customerId);

    @Query("SELECT COALESCE(SUM(-l.delta), 0) FROM ScanCreditLedgerEntity l WHERE l.customerId = :customerId AND l.delta < 0")
    int sumConsumedCreditsByCustomerId(@Param("customerId") String customerId);

    List<ScanCreditLedgerEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
}
