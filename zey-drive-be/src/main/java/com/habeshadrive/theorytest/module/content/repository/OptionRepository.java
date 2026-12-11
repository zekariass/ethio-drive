package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.Option;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OptionRepository extends JpaRepository<Option, Long> {
    List<Option> findByQuestionIdOrderByPosition(Long questionId);

    List<Option> findByQuestionIdAndDeletedAtIsNullOrderByPosition(Long questionId);

    List<Option> findByQuestionIdInAndDeletedAtIsNullOrderByQuestionIdAscPositionAsc(java.util.Collection<Long> questionIds);
}
