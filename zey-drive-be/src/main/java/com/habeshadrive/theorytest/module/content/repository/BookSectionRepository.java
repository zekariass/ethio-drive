package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.BookSection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface BookSectionRepository extends JpaRepository<BookSection, Long> {
    Optional<BookSection> findByNumber(String number);
    List<BookSection> findByBookIdOrderBySortOrderAsc(Long bookId);

    List<BookSection> findAllByOrderBySortOrderAscIdAsc();

    List<BookSection> findByParentIdOrderBySortOrderAsc(Long parentId);
}
