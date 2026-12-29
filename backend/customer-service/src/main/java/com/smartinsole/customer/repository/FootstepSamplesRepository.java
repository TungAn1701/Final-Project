package com.smartinsole.customer.repository;

import com.smartinsole.customer.entity.FootstepSamplesEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface FootstepSamplesRepository extends JpaRepository<FootstepSamplesEntity, String> {

    Optional<FootstepSamplesEntity> findByFootstepIdAndFootstep_Session_Id(String footstepId, String sessionId);
}
