package com.habeshadrive.theorytest.module.support.repository;

import com.habeshadrive.theorytest.module.support.domain.Issue;
import com.habeshadrive.theorytest.module.support.domain.IssueCategory;
import com.habeshadrive.theorytest.module.support.domain.IssueSeverity;
import com.habeshadrive.theorytest.module.support.domain.IssueSource;
import com.habeshadrive.theorytest.module.support.domain.IssueStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface IssueRepository extends JpaRepository<Issue, Long>, JpaSpecificationExecutor<Issue> {

    /** What the summary counts, without the text. */
    interface Facts {
        IssueStatus getStatus();
        IssueSeverity getSeverity();
        IssueCategory getCategory();
        IssueSource getSource();
        UUID getReporterId();
        String getReporterRole();
        UUID getAssigneeId();
        UUID getResolvedBy();
    }

    List<Facts> findByCreatedAtGreaterThanEqual(Instant from);

    @Modifying
    @Query("UPDATE Issue i SET i.reporterId = :newUserId WHERE i.reporterId = :oldUserId")
    int updateReporterId(@Param("oldUserId") UUID oldUserId, @Param("newUserId") UUID newUserId);
}
