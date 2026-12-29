package com.smartinsole.payment.repository;

import com.smartinsole.payment.entity.CustomerDeviceEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomerDeviceRepository extends JpaRepository<CustomerDeviceEntity, String> {
    List<CustomerDeviceEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    boolean existsBySensorCode(String sensorCode);
    Optional<CustomerDeviceEntity> findBySensorCode(String sensorCode);
    List<CustomerDeviceEntity> findByOrderCode(String orderCode);
}
