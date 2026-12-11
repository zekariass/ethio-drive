package com.habeshadrive.theorytest.module.offline.repository;

import com.habeshadrive.theorytest.module.offline.domain.SyncEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface SyncEventRepository extends JpaRepository<SyncEvent, Long> {
    Optional<SyncEvent> findByClientEventId(UUID clientEventId);
    boolean existsByClientEventId(UUID clientEventId);
}
