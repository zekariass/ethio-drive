package com.habeshadrive.theorytest.module.user.repository;

import com.habeshadrive.theorytest.module.user.domain.UserSettings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserSettingsRepository extends JpaRepository<UserSettings, Long> {
    List<UserSettings> findByUserId(UUID userId);
    Optional<UserSettings> findByUserIdAndSettingName(UUID userId, String settingName);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(
        "DELETE FROM UserSettings us WHERE us.userId = :oldUserId " +
        "AND us.settingName IN (SELECT us2.settingName FROM UserSettings us2 WHERE us2.userId = :newUserId)")
    int deleteConflictingSettings(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                                  @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE UserSettings us SET us.userId = :newUserId WHERE us.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}
