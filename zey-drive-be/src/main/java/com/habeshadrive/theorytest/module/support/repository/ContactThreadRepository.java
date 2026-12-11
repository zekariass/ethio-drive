package com.habeshadrive.theorytest.module.support.repository;

import com.habeshadrive.theorytest.module.support.domain.ContactMessageStatus;
import com.habeshadrive.theorytest.module.support.domain.ContactThread;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ContactThreadRepository extends JpaRepository<ContactThread, Long> {
    Optional<ContactThread> findByIdAndUserId(Long id, UUID userId);
    Optional<ContactThread> findByIdAndGuestEmail(Long id, String guestEmail);
    Optional<ContactThread> findByReference(String reference);
    Optional<ContactThread> findByReferenceAndGuestEmail(String reference, String guestEmail);
    Page<ContactThread> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);
    Page<ContactThread> findByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, ContactMessageStatus status, Pageable pageable);
    Page<ContactThread> findByGuestEmailOrderByCreatedAtDesc(String guestEmail, Pageable pageable);
    Page<ContactThread> findByGuestEmailAndStatusOrderByCreatedAtDesc(String guestEmail, ContactMessageStatus status, Pageable pageable);
    Page<ContactThread> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<ContactThread> findByStatusOrderByCreatedAtDesc(ContactMessageStatus status, Pageable pageable);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE ContactThread t SET t.userId = :newUserId WHERE t.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}
