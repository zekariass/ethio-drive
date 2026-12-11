package com.habeshadrive.theorytest.module.auth.repository;

import com.habeshadrive.theorytest.module.auth.domain.PhoneOtp;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface PhoneOtpRepository extends JpaRepository<PhoneOtp, Long> {

    @Query("SELECT o FROM PhoneOtp o WHERE o.phoneNumber = :phoneNumber AND o.consumedAt IS NULL AND o.expiresAt > :now ORDER BY o.createdAt DESC")
    List<PhoneOtp> findActiveByPhoneNumber(@Param("phoneNumber") String phoneNumber, @Param("now") Instant now);

    @Query("SELECT o FROM PhoneOtp o WHERE o.phoneNumber = :phoneNumber AND o.consumedAt IS NULL AND o.expiresAt > :now ORDER BY o.createdAt DESC")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<PhoneOtp> findActiveByPhoneNumberForUpdate(@Param("phoneNumber") String phoneNumber, @Param("now") Instant now);

    @Modifying
    @Query("UPDATE PhoneOtp o SET o.consumedAt = :now WHERE o.phoneNumber = :phoneNumber AND o.consumedAt IS NULL")
    int invalidateActiveOtps(@Param("phoneNumber") String phoneNumber, @Param("now") Instant now);
}
