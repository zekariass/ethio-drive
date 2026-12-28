package com.habeshadrive.theorytest.module.support.repository;

import com.habeshadrive.theorytest.module.support.domain.IssueNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface IssueNoteRepository extends JpaRepository<IssueNote, Long> {

    List<IssueNote> findByIssueIdOrderByIdAsc(Long issueId);
}
