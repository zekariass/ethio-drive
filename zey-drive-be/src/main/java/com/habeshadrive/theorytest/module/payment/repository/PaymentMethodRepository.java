package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentMethodRepository extends JpaRepository<PaymentMethod, Long> {

    List<PaymentMethod> findByJurisdictionIdAndIsActiveTrueOrderByDisplayOrderAsc(Long jurisdictionId);

    List<PaymentMethod> findByJurisdictionIdAndPaymentChannelAndIsActiveTrueOrderByDisplayOrderAsc(
            Long jurisdictionId, String paymentChannel);

    @Query("SELECT pm FROM PaymentMethod pm WHERE pm.paymentChannel = 'ONLINE_PAYMENT' AND pm.isActive = true")
    Optional<PaymentMethod> findActiveOnlinePaymentMethod();

    @Query("SELECT pm FROM PaymentMethod pm WHERE pm.paymentChannel = 'MANUAL_TRANSFER' AND pm.isActive = true ORDER BY pm.displayOrder ASC")
    List<PaymentMethod> findAllActiveManualMethods();

    @Query("SELECT pm FROM PaymentMethod pm WHERE pm.paymentChannel = 'MANUAL_TRANSFER' AND pm.isActive = true AND pm.jurisdictionId = :jurisdictionId ORDER BY pm.displayOrder ASC")
    List<PaymentMethod> findActiveManualMethodsByJurisdiction(@Param("jurisdictionId") Long jurisdictionId);

    @Query("SELECT COUNT(pm) FROM PaymentMethod pm WHERE pm.paymentChannel = 'ONLINE_PAYMENT' AND pm.isActive = true")
    long countActiveOnlinePaymentMethods();

    Optional<PaymentMethod> findByJurisdictionIdAndCode(Long jurisdictionId, String code);
}
