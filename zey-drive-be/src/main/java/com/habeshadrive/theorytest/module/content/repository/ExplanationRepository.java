package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.Explanation;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ExplanationRepository extends JpaRepository<Explanation, Long> {
    Optional<Explanation> findByQuestionIdAndDeletedAtIsNull(Long questionId);

    List<Explanation> findByQuestionIdInAndDeletedAtIsNull(java.util.Collection<Long> questionIds);
}
