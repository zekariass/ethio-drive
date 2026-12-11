package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EntitlementRepository extends JpaRepository<Entitlement, Long> {
    
    List<Entitlement> findByUserIdAndDeletedAtIsNull(UUID userId);
    
    List<Entitlement> findByUserIdAndJurisdiction_IdAndDeletedAtIsNull(UUID userId, Long jurisdictionId);
    
    @Query("SELECT e FROM Entitlement e WHERE e.userId = :userId AND e.jurisdiction.id = :jurisdictionId " +
           "AND e.status = 'active' AND e.startsAt <= :now " +
           "AND (e.expiresAt IS NULL OR e.expiresAt > :now) " +
           "AND (e.currentPeriodEnd IS NULL OR e.currentPeriodEnd > :now) " +
           "AND e.deletedAt IS NULL")
    Optional<Entitlement> findActiveEntitlement(UUID userId, Long jurisdictionId, Instant now);
    
    @Query("SELECT e FROM Entitlement e WHERE e.userId = :userId AND e.status = 'active' " +
           "AND e.startsAt <= :now " +
           "AND (e.expiresAt IS NULL OR e.expiresAt > :now) " +
           "AND (e.currentPeriodEnd IS NULL OR e.currentPeriodEnd > :now) " +
           "AND e.deletedAt IS NULL ORDER BY e.expiresAt DESC NULLS FIRST")
    List<Entitlement> findActiveEntitlementsByUserId(UUID userId, Instant now);
    
    @Query("SELECT e FROM Entitlement e WHERE e.userId = :userId " +
           "AND e.jurisdiction.id = :jurisdictionId AND e.status = 'active' " +
           "AND e.deletedAt IS NULL")
    Optional<Entitlement> findActiveEntitlementIgnoringExpiration(UUID userId, Long jurisdictionId);
    
    List<Entitlement> findByJurisdiction_IdAndStatusAndDeletedAtIsNull(Long jurisdictionId, String status);
    
    @Query("SELECT COUNT(e) > 0 FROM Entitlement e WHERE e.userId = :userId " +
           "AND e.jurisdiction.id = :jurisdictionId AND e.status = 'active' " +
           "AND e.startsAt <= :now " +
           "AND (e.expiresAt IS NULL OR e.expiresAt > :now) " +
           "AND (e.currentPeriodEnd IS NULL OR e.currentPeriodEnd > :now) " +
           "AND e.deletedAt IS NULL")
    boolean hasActiveEntitlement(@Param("userId") UUID userId, @Param("jurisdictionId") Long jurisdictionId, @Param("now") Instant now);
    
    @Query("SELECT COUNT(e) > 0 FROM Entitlement e WHERE e.userId = :userId " +
           "AND e.jurisdiction.id = :jurisdictionId " +
           "AND e.status = 'active' " +
           "AND (e.expiresAt IS NULL OR e.expiresAt > :now) " +
           "AND e.deletedAt IS NULL")
    boolean hasWebAccess(@Param("userId") UUID userId, @Param("jurisdictionId") Long jurisdictionId, @Param("now") Instant now);
}
