package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.Book;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface BookRepository extends JpaRepository<Book, Long> {
    Optional<Book> findByCode(String code);
    List<Book> findByActiveTrueOrderBySortOrderAsc();

    Optional<Book> findByNumber(String number);

    List<Book> findAllByOrderBySortOrderAscIdAsc();
}
