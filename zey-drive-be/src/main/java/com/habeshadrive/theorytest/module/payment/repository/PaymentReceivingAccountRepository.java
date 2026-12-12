package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.PaymentReceivingAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PaymentReceivingAccountRepository extends JpaRepository<PaymentReceivingAccount, Long> {

    List<PaymentReceivingAccount> findByPaymentMethod_IdOrderByDisplayOrderAscIdAsc(Long paymentMethodId);

    List<PaymentReceivingAccount> findByPaymentMethod_IdAndIsActiveTrueOrderByDisplayOrderAscIdAsc(Long paymentMethodId);
}
