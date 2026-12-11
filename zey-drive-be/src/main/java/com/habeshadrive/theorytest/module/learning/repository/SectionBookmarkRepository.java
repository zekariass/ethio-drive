package com.habeshadrive.theorytest.module.learning.repository;

import com.habeshadrive.theorytest.module.learning.domain.SectionBookmark;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface SectionBookmarkRepository extends JpaRepository<SectionBookmark, Long> {
    Optional<SectionBookmark> findByUserIdAndBookSectionId(UUID userId, Long bookSectionId);
    List<SectionBookmark> findByUserId(UUID userId);
}
