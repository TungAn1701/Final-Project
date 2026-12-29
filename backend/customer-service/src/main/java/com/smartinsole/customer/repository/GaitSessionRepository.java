package com.smartinsole.customer.repository;

import com.smartinsole.customer.entity.GaitSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

@Repository
public interface GaitSessionRepository extends JpaRepository<GaitSessionEntity, String> {

    List<GaitSessionEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);

    List<GaitSessionEntity> findAllByOrderByCreatedAtDesc();

    @Query("SELECT s FROM GaitSessionEntity s JOIN FETCH s.customer WHERE s.id = :id")
    Optional<GaitSessionEntity> findWithCustomerById(@Param("id") String id);

    /** Locks the session row so parallel footsteps and session completion cannot overwrite each other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM GaitSessionEntity s WHERE s.id = :id")
    Optional<GaitSessionEntity> findByIdForUpdate(@Param("id") String id);
}
