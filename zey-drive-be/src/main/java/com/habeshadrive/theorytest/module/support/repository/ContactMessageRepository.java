package com.habeshadrive.theorytest.module.support.repository;

import com.habeshadrive.theorytest.module.support.domain.ContactMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ContactMessageRepository extends JpaRepository<ContactMessage, Long> {
    List<ContactMessage> findByThreadIdOrderByCreatedAtAsc(Long threadId);

    List<ContactMessage> findBySenderId(UUID senderId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE ContactMessage m SET m.senderId = :newUserId WHERE m.senderId = :oldUserId")
    int updateSenderIdBySenderId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                                 @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}
