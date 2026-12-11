package com.habeshadrive.theorytest.module.offline.repository;

import com.habeshadrive.theorytest.module.offline.domain.EntitlementLease;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface EntitlementLeaseRepository extends JpaRepository<EntitlementLease, Long> {
    List<EntitlementLease> findByUserIdOrderByIssuedAtDesc(UUID userId);
}
