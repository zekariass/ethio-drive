package com.habeshadrive.theorytest.module.user.repository;

import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserJurisdictionRepository extends JpaRepository<UserJurisdiction, Long> {
    List<UserJurisdiction> findByUserId(UUID userId);
    Optional<UserJurisdiction> findByUserIdAndIsActiveTrue(UUID userId);
    Optional<UserJurisdiction> findByUserIdAndJurisdictionId(UUID userId, Long jurisdictionId);
    
    @Modifying
    @Query("UPDATE UserJurisdiction uj SET uj.isActive = false WHERE uj.userId = :userId")
    void deactivateAllForUser(UUID userId);
}
