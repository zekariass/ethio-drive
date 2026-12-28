package com.habeshadrive.theorytest.module.user.repository;

import com.habeshadrive.theorytest.module.user.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailAndDeletedAtIsNull(String email);
    Optional<User> findByIdAndDeletedAtIsNull(UUID id);
    boolean existsByEmailAndDeletedAtIsNull(String email);
    Optional<User> findByAuthProviderAndProviderIdAndDeletedAtIsNull(String authProvider, String providerId);
    Page<User> findByDeletedAtIsNull(Pageable pageable);
    java.util.List<User> findByRoleInAndDeletedAtIsNull(java.util.Collection<String> roles);

    @Query("SELECT u FROM User u WHERE lower(u.email) = lower(:email) AND u.deletedAt IS NULL")
    Optional<User> findActiveByEmailIgnoreCase(@Param("email") String email);

    @Query("SELECT u FROM User u WHERE lower(u.email) = lower(:email) AND u.deletedAt IS NULL")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findActiveByEmailIgnoreCaseForUpdate(@Param("email") String email);

    @Query("SELECT u FROM User u WHERE u.providerId = :providerId AND u.deletedAt IS NULL AND u.authProvider IN :providers")
    Optional<User> findActiveByProviderIdAndAuthProviderIn(@Param("providerId") String providerId, @Param("providers") List<String> providers);

    @Query("SELECT u FROM User u WHERE u.providerId = :providerId AND u.deletedAt IS NULL AND u.authProvider IN :providers")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findActiveByProviderIdAndAuthProviderInForUpdate(@Param("providerId") String providerId, @Param("providers") List<String> providers);

    @Query("SELECT u FROM User u WHERE u.providerId = :providerId AND u.deletedAt IS NULL")
    Optional<User> findActiveByProviderId(@Param("providerId") String providerId);

    @Query("SELECT CASE WHEN COUNT(u) > 0 THEN true ELSE false END FROM User u WHERE lower(u.email) = lower(:email) AND u.deletedAt IS NULL")
    boolean existsActiveByEmailIgnoreCase(@Param("email") String email);

    Optional<User> findByPhoneNumberAndDeletedAtIsNull(String phoneNumber);

    boolean existsByPhoneNumberAndDeletedAtIsNull(String phoneNumber);

    @Query("SELECT u FROM User u WHERE u.phoneNumber = :phoneNumber AND u.deletedAt IS NULL")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findActiveByPhoneNumberForUpdate(@Param("phoneNumber") String phoneNumber);
}
