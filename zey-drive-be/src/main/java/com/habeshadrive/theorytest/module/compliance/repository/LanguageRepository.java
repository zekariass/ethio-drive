package com.habeshadrive.theorytest.module.compliance.repository;

import com.habeshadrive.theorytest.module.compliance.domain.Language;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LanguageRepository extends JpaRepository<Language, Long> {
    Optional<Language> findByCode(String code);
    Optional<Language> findByCodeAndDeletedAtIsNull(String code);
    Optional<Language> findByIdAndDeletedAtIsNull(Long id);
    List<Language> findByDeletedAtIsNull();
    List<Language> findByDeletedAtIsNullOrderBySortOrderAsc();
    List<Language> findByIsContentEnabledTrueAndDeletedAtIsNullOrderBySortOrderAsc();
    Page<Language> findByDeletedAtIsNull(Pageable pageable);
    boolean existsByCodeAndDeletedAtIsNull(String code);
}
