package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.BookSection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface BookSectionRepository extends JpaRepository<BookSection, Long> {
    Optional<BookSection> findByNumber(String number);
    List<BookSection> findByBookIdOrderBySortOrderAsc(Long bookId);

    List<BookSection> findAllByOrderBySortOrderAscIdAsc();

    List<BookSection> findByParentIdOrderBySortOrderAsc(Long parentId);

    /** Live sections without their texts: id, book id, parent id, number, sort order, book number. */
    @Query("SELECT s.id, b.id, p.id, s.number, s.sortOrder, b.number FROM BookSection s JOIN s.book b LEFT JOIN s.parent p "
            + "WHERE s.active = true AND b.active = true")
    List<Object[]> findLiveOutline();
}
