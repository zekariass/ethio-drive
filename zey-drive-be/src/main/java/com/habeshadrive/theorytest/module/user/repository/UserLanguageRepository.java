package com.habeshadrive.theorytest.module.user.repository;

import com.habeshadrive.theorytest.module.user.domain.UserLanguage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserLanguageRepository extends JpaRepository<UserLanguage, Long> {
    List<UserLanguage> findByUserId(UUID userId);
    List<UserLanguage> findByUserIdAndJurisdictionId(UUID userId, Long jurisdictionId);
    Optional<UserLanguage> findByUserIdAndJurisdictionIdAndLanguageId(UUID userId, Long jurisdictionId, Long languageId);
    boolean existsByUserIdAndJurisdictionIdAndLanguageId(UUID userId, Long jurisdictionId, Long languageId);
    void deleteByUserIdAndJurisdictionIdAndLanguageId(UUID userId, Long jurisdictionId, Long languageId);
    
    Page<UserLanguage> findByUserId(UUID userId, Pageable pageable);
}
