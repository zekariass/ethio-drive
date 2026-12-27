package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.util.YouTubeLinks;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Billing rules an admin can change in Back office → Settings (system_config), with the
 * environment value (billing.max-transfer-age-hours) as the fallback for the transfer age.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class BillingSettings {

    /** How old a transfer may be when its receipt is checked, and how long a started payment stays open. */
    public static final String MAX_TRANSFER_AGE_HOURS = "payment.max_transfer_age_hours";
    /** Values outside 1..720 hours (30 days) are ignored. */
    public static final int MAX_ALLOWED_HOURS = 720;
    /** YouTube link of the "how to pay and verify" video; empty = no video. */
    public static final String HELP_VIDEO_URL = "payment.help_video_url";

    private final JdbcTemplate jdbc;
    private final BillingProperties billingProperties;

    public int maxTransferAgeHours() {
        int fallback = billingProperties.getMaxTransferAgeHours();
        String v;
        try {
            v = jdbc.query("SELECT value FROM system_config WHERE name = ? ORDER BY id LIMIT 1",
                    rs -> rs.next() ? rs.getString(1) : null, MAX_TRANSFER_AGE_HOURS);
        } catch (DataAccessException e) {
            log.warn("Could not read {}: {}; using {} h", MAX_TRANSFER_AGE_HOURS, e.getMessage(), fallback);
            return fallback;
        }
        if (v == null) return fallback;
        try {
            int n = Integer.parseInt(v.trim());
            if (n >= 1 && n <= MAX_ALLOWED_HOURS) return n;
        } catch (NumberFormatException ignored) { }
        log.warn("{} = '{}' is not 1..{} hours; using {} h", MAX_TRANSFER_AGE_HOURS, v, MAX_ALLOWED_HOURS, fallback);
        return fallback;
    }

    /** Id of the YouTube video shown on the pay-by-transfer screen, or null when none is set. Never fails: it is only help. */
    public String helpVideoId() {
        try {
            String v = jdbc.query("SELECT value FROM system_config WHERE name = ? ORDER BY id LIMIT 1",
                    rs -> rs.next() ? rs.getString(1) : null, HELP_VIDEO_URL);
            return YouTubeLinks.videoId(v).orElse(null);
        } catch (DataAccessException e) {
            log.warn("Could not read {}: {}", HELP_VIDEO_URL, e.getMessage());
            return null;
        }
    }
}
