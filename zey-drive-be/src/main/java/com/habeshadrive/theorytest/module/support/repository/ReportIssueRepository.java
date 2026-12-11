package com.habeshadrive.theorytest.module.support.repository;

import com.habeshadrive.theorytest.module.support.domain.ReportIssue;
import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReportIssueRepository extends JpaRepository<ReportIssue, Long> {
    Optional<ReportIssue> findByIdAndUserId(Long id, UUID userId);
    Page<ReportIssue> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);
    Page<ReportIssue> findByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, ReportIssueStatus status, Pageable pageable);
    Page<ReportIssue> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<ReportIssue> findByStatusOrderByCreatedAtDesc(ReportIssueStatus status, Pageable pageable);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE ReportIssue r SET r.userId = :newUserId WHERE r.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}
