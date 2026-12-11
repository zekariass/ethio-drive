package com.habeshadrive.theorytest.module.offline.repository;

import com.habeshadrive.theorytest.module.offline.domain.Device;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface DeviceRepository extends JpaRepository<Device, Long> {
    Optional<Device> findByUserIdAndDeviceUuid(UUID userId, UUID deviceUuid);
    List<Device> findByUserIdAndRevokedAtIsNullOrderByLastSeenDesc(UUID userId);
}
