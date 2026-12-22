package com.habeshadrive.theorytest.module.auth.repository;

import com.habeshadrive.theorytest.module.auth.domain.EmailOtp;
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
public interface EmailOtpRepository extends JpaRepository<EmailOtp, Long> {

    @Query("SELECT o FROM EmailOtp o WHERE o.email = :email AND o.consumedAt IS NULL AND o.expiresAt > :now ORDER BY o.createdAt DESC")
    List<EmailOtp> findActiveByEmail(@Param("email") String email, @Param("now") Instant now);

    @Query("SELECT o FROM EmailOtp o WHERE o.email = :email AND o.consumedAt IS NULL AND o.expiresAt > :now ORDER BY o.createdAt DESC")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<EmailOtp> findActiveByEmailForUpdate(@Param("email") String email, @Param("now") Instant now);

    @Modifying
    @Query("UPDATE EmailOtp o SET o.consumedAt = :now WHERE o.email = :email AND o.consumedAt IS NULL")
    int invalidateActiveOtps(@Param("email") String email, @Param("now") Instant now);
}
