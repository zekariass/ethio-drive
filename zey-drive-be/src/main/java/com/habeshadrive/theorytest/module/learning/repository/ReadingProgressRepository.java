package com.habeshadrive.theorytest.module.learning.repository;

import com.habeshadrive.theorytest.module.learning.domain.ReadingProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface ReadingProgressRepository extends JpaRepository<ReadingProgress, Long> {
    Optional<ReadingProgress> findByUserIdAndBookSectionId(UUID userId, Long bookSectionId);
    List<ReadingProgress> findByUserId(UUID userId);
}
