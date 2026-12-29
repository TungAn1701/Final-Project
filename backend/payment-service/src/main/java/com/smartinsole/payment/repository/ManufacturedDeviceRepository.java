package com.smartinsole.payment.repository;

import com.smartinsole.payment.entity.ManufacturedDeviceEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ManufacturedDeviceRepository extends JpaRepository<ManufacturedDeviceEntity, String> {
}
