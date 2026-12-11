package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.ContentRelease;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface ContentReleaseRepository extends JpaRepository<ContentRelease, Long> {
    Optional<ContentRelease> findFirstByLangOrderByVersionDesc(String lang);
    Optional<ContentRelease> findByVersionAndLang(Integer version, String lang);
}
