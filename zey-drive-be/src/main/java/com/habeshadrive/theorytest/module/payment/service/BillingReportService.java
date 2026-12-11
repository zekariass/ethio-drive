package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Admin revenue/usage summary (IMPLEMENTATION_PLAN §3.4): succeeded payments by package, method and
 * day (days in Africa/Addis_Ababa), active entitled users, and devices seen in the last 7/30 days.
 * Revenue counts payments by paid_at; amounts are santim.
 */
@Service
@RequiredArgsConstructor
public class BillingReportService {

    static final ZoneId ZONE = ZoneId.of("Africa/Addis_Ababa");

    private final JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public Map<String, Object> summary(String fromRaw, String toRaw) {
        LocalDate to = parse(toRaw, LocalDate.now(ZONE));
        LocalDate from = parse(fromRaw, to.minusDays(29));
        if (from.isAfter(to)) throw new BadRequestException("from must not be after to");
        if (from.plusDays(366).isBefore(to)) throw new BadRequestException("range is limited to 366 days");
        Timestamp start = Timestamp.from(from.atStartOfDay(ZONE).toInstant());
        Timestamp end = Timestamp.from(to.plusDays(1).atStartOfDay(ZONE).toInstant());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("from", from.toString());
        out.put("to", to.toString());
        out.put("timeZone", ZONE.getId());
        out.put("currency", "ETB");
        out.put("totals", jdbc.queryForMap("""
                SELECT count(*) AS payments, COALESCE(sum(amount_minor), 0) AS "revenueMinor",
                       count(DISTINCT user_id) AS payers
                FROM payments WHERE status = 'succeeded' AND paid_at >= ? AND paid_at < ?""", start, end));
        out.put("byPackage", jdbc.queryForList("""
                SELECT sp.id AS "packageId", COALESCE(sp.code, p.subscription_period_snapshot) AS code,
                       count(*) AS payments, sum(p.amount_minor) AS "revenueMinor"
                FROM payments p LEFT JOIN subscription_packages sp ON sp.id = p.subscription_package_id
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                GROUP BY sp.id, COALESCE(sp.code, p.subscription_period_snapshot)
                ORDER BY "revenueMinor" DESC""", start, end));
        out.put("byMethod", jdbc.queryForList("""
                SELECT COALESCE(p.checkout_method, pm.code, p.payment_channel) AS method, p.payment_channel AS channel,
                       count(*) AS payments, sum(p.amount_minor) AS "revenueMinor"
                FROM payments p LEFT JOIN payment_methods pm ON pm.id = p.payment_method_id
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                GROUP BY 1, 2 ORDER BY "revenueMinor" DESC""", start, end));
        out.put("byDay", jdbc.queryForList("""
                SELECT to_char((p.paid_at AT TIME ZONE 'Africa/Addis_Ababa')::date, 'YYYY-MM-DD') AS date,
                       count(*) AS payments, sum(p.amount_minor) AS "revenueMinor"
                FROM payments p
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                GROUP BY 1 ORDER BY 1""", start, end));
        Map<String, Object> statuses = new LinkedHashMap<>();
        jdbc.query("SELECT status, count(*) FROM payments WHERE created_at >= ? AND created_at < ? GROUP BY status ORDER BY status",
                rs -> { statuses.put(rs.getString(1), rs.getLong(2)); }, start, end);
        out.put("paymentsCreatedByStatus", statuses);
        out.put("activeEntitledUsers", jdbc.queryForObject("""
                SELECT count(DISTINCT user_id) FROM entitlements
                WHERE status = 'active' AND deleted_at IS NULL AND starts_at <= NOW()
                  AND (expires_at IS NULL OR expires_at > NOW())""", Long.class));
        out.put("devicesSeen", jdbc.queryForMap("""
                SELECT count(*) FILTER (WHERE last_seen > NOW() - INTERVAL '7 days')  AS "last7Days",
                       count(*) FILTER (WHERE last_seen > NOW() - INTERVAL '30 days') AS "last30Days",
                       count(DISTINCT user_id) FILTER (WHERE last_seen > NOW() - INTERVAL '7 days')  AS "users7Days",
                       count(DISTINCT user_id) FILTER (WHERE last_seen > NOW() - INTERVAL '30 days') AS "users30Days"
                FROM devices WHERE revoked_at IS NULL"""));
        return out;
    }

    private static LocalDate parse(String raw, LocalDate fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        try {
            return LocalDate.parse(raw.trim().length() > 10 ? raw.trim().substring(0, 10) : raw.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("dates must be yyyy-MM-dd");
        }
    }

}
