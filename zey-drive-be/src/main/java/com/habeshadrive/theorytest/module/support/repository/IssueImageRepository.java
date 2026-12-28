package com.habeshadrive.theorytest.module.support.repository;

import com.habeshadrive.theorytest.module.support.domain.IssueImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface IssueImageRepository extends JpaRepository<IssueImage, Long> {

    List<IssueImage> findByIssueIdOrderByIdAsc(Long issueId);

    long countByIssueId(Long issueId);

    long countByByStaffFalseAndCreatedAtGreaterThanEqual(Instant from);
}
