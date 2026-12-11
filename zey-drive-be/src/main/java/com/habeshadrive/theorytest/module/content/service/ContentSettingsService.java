package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import com.habeshadrive.theorytest.module.system.repository.SystemConfigRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Content settings kept in {@code system_config} (CONTRACT §3): {@code question.max_options} (default 4, 2..5) and
 * {@code free.mock_tests} (default 1), plus the default jurisdiction (ET) that owns topics and configs.
 */
@Service
@RequiredArgsConstructor
public class ContentSettingsService {

    public static final String MAX_OPTIONS = "question.max_options";
    public static final String FREE_MOCK_TESTS = "free.mock_tests";
    public static final int HARD_MAX_OPTIONS = 5;

    private final SystemConfigRepository systemConfigRepository;
    private final JurisdictionRepository jurisdictionRepository;

    @Transactional(readOnly = true)
    public Jurisdiction defaultJurisdiction() {
        return jurisdictionRepository.findByCodeAndDeletedAtIsNull("ET")
                .or(() -> jurisdictionRepository.findByActiveTrueAndDeletedAtIsNull().stream().findFirst())
                .orElseThrow(() -> new IllegalStateException("No jurisdiction configured"));
    }

    @Transactional(readOnly = true)
    public int maxOptions() {
        return Math.max(2, Math.min(HARD_MAX_OPTIONS, intValue(MAX_OPTIONS, 4)));
    }

    @Transactional(readOnly = true)
    public int freeMockTests() {
        return Math.max(0, intValue(FREE_MOCK_TESTS, 1));
    }

    @Transactional(readOnly = true)
    public int intValue(String name, int fallback) {
        Jurisdiction j = defaultJurisdiction();
        return systemConfigRepository.findByJurisdiction_IdAndName(j.getId(), name)
                .map(c -> {
                    try {
                        return Integer.parseInt(c.getValue().trim());
                    } catch (NumberFormatException e) {
                        return fallback;
                    }
                }).orElse(fallback);
    }

    /** Upserts a system_config value for the default jurisdiction. */
    @Transactional
    public void set(String name, String value) {
        if (MAX_OPTIONS.equals(name)) {
            int v = Integer.parseInt(value);
            if (v < 2 || v > HARD_MAX_OPTIONS) {
                throw new BadRequestException("maxOptions must be between 2 and " + HARD_MAX_OPTIONS);
            }
        }
        Jurisdiction j = defaultJurisdiction();
        SystemConfig c = systemConfigRepository.findByJurisdiction_IdAndName(j.getId(), name)
                .orElseGet(() -> {
                    SystemConfig n = new SystemConfig();
                    n.setJurisdiction(j);
                    n.setName(name);
                    return n;
                });
        c.setValue(value);
        systemConfigRepository.save(c);
    }
}
