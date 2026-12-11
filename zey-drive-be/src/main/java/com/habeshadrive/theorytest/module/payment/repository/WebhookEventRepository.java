package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.WebhookEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface WebhookEventRepository extends JpaRepository<WebhookEvent, Long> {

    // ===== NEW: provider-neutral queries =====

    Optional<WebhookEvent> findByProviderCodeAndProviderEventId(String providerCode, String providerEventId);

    Optional<WebhookEvent> findByPaymentId(Long paymentId);

    Page<WebhookEvent> findByProcessingStatus(String processingStatus, Pageable pageable);

    @Query("SELECT we FROM WebhookEvent we WHERE we.processingStatus = :status AND we.createdAt >= :cutoff ORDER BY we.createdAt ASC")
    List<WebhookEvent> findPendingSince(@Param("status") String status, @Param("cutoff") Instant cutoff);
}