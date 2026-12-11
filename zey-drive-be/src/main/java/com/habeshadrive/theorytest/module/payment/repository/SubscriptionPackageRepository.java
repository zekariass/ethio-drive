package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubscriptionPackageRepository extends JpaRepository<SubscriptionPackage, Long> {
    
    // Find by code
    Optional<SubscriptionPackage> findByCode(String code);
    
    // Find all packages for a jurisdiction
    List<SubscriptionPackage> findByJurisdictionIdOrderByAmountMinorAsc(Long jurisdictionId);
    
    // Find active packages for a jurisdiction
    @Query("SELECT sp FROM SubscriptionPackage sp LEFT JOIN FETCH sp.jurisdiction WHERE sp.jurisdictionId = :jurisdictionId AND sp.isActive = true ORDER BY sp.amountMinor ASC")
    List<SubscriptionPackage> findActiveByJurisdictionId(@Param("jurisdictionId") Long jurisdictionId);
    
    // Find by jurisdiction and period
    Optional<SubscriptionPackage> findByJurisdictionIdAndPeriod(Long jurisdictionId, String period);
    
    // Search by name or code
    @Query("SELECT sp FROM SubscriptionPackage sp WHERE " +
           "LOWER(sp.code) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           "EXISTS (SELECT 1 FROM SubscriptionPackageTranslation t WHERE t.subscriptionPackage = sp " +
           "AND LOWER(t.name) LIKE LOWER(CONCAT('%', :search, '%')))")
    List<SubscriptionPackage> searchByNameOrCode(@Param("search") String search);
    
    // Search by name or code within jurisdiction
    @Query("SELECT sp FROM SubscriptionPackage sp WHERE sp.jurisdictionId = :jurisdictionId AND " +
           "(LOWER(sp.code) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           "EXISTS (SELECT 1 FROM SubscriptionPackageTranslation t WHERE t.subscriptionPackage = sp " +
           "AND LOWER(t.name) LIKE LOWER(CONCAT('%', :search, '%'))))")
    List<SubscriptionPackage> searchByNameOrCodeInJurisdiction(
            @Param("jurisdictionId") Long jurisdictionId, 
            @Param("search") String search);
    
    // Check if code exists
    boolean existsByCode(String code);
    
    // Check if code exists excluding specific ID
    @Query("SELECT CASE WHEN COUNT(sp) > 0 THEN true ELSE false END FROM SubscriptionPackage sp " +
           "WHERE sp.code = :code AND sp.id != :excludeId")
    boolean existsByCodeExcludingId(@Param("code") String code, @Param("excludeId") Long excludeId);
}
