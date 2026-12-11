package com.habeshadrive.theorytest.module.assessment.repository;

import com.habeshadrive.theorytest.module.assessment.domain.MockTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface MockTestRepository extends JpaRepository<MockTest, Long> {
    Page<MockTest> findByUserId(UUID userId, Pageable pageable);
    Page<MockTest> findByUserIdAndStatus(UUID userId, String status, Pageable pageable);
    Optional<MockTest> findByIdAndUserId(Long id, UUID userId);
    
    // Admin filtering methods
    Page<MockTest> findByStatus(String status, Pageable pageable);
    Page<MockTest> findByJurisdictionId(Long jurisdictionId, Pageable pageable);
    Page<MockTest> findByJurisdictionIdAndStatus(Long jurisdictionId, String status, Pageable pageable);
    Page<MockTest> findByUserIdAndJurisdictionIdAndLicenceCategoryId(UUID userId, Long jurisdictionId, Long licenceCategoryId, Pageable pageable);
    Page<MockTest> findByUserIdAndJurisdictionIdAndLicenceCategoryIdAndStatus(UUID userId, Long jurisdictionId, Long licenceCategoryId, String status, Pageable pageable);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE MockTest m SET m.userId = :newUserId WHERE m.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);

    java.util.List<MockTest> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    Optional<MockTest> findByClientEventId(UUID clientEventId);
}
