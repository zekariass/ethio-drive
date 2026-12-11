package com.habeshadrive.theorytest.module.compliance.repository;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JurisdictionRepository extends JpaRepository<Jurisdiction, Long> {
    List<Jurisdiction> findByCountryId(Long countryId);
    List<Jurisdiction> findByActiveTrueAndDeletedAtIsNull();
    List<Jurisdiction> findByCountryIdAndActiveTrueAndDeletedAtIsNull(Long countryId);
    Optional<Jurisdiction> findByCode(String code);
    Optional<Jurisdiction> findByCodeAndDeletedAtIsNull(String code);
    Optional<Jurisdiction> findByIdAndDeletedAtIsNull(Long id);
    
    // Pagination support
    Page<Jurisdiction> findByActiveTrueAndDeletedAtIsNull(Pageable pageable);
    Page<Jurisdiction> findByDeletedAtIsNull(Pageable pageable);
    Page<Jurisdiction> findByCountryIdAndActiveTrueAndDeletedAtIsNull(Long countryId, Pageable pageable);
    Page<Jurisdiction> findByCountryIdAndDeletedAtIsNull(Long countryId, Pageable pageable);
    
    // Count methods
    int countByCountryIdAndActiveTrueAndDeletedAtIsNull(Long countryId);
}
