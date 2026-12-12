package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.PaymentChannelSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentChannelSettingRepository extends JpaRepository<PaymentChannelSetting, Long> {

    Optional<PaymentChannelSetting> findByJurisdictionIdAndChannel(Long jurisdictionId, String channel);

    List<PaymentChannelSetting> findByJurisdictionIdOrderByChannelAsc(Long jurisdictionId);
}
