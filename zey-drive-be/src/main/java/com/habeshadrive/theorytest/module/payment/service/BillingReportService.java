package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Admin revenue/usage summary (IMPLEMENTATION_PLAN §3.4): succeeded payments by period (day, week,
 * month or year, in Africa/Addis_Ababa), package and method; active premium users (paid and given free); devices seen in the
 * last 7/30 days; and a CSV of the paid payments.
 * <p>
 * Revenue counts payments by paid_at. The amount is what was received: {@code received_amount_minor}
 * when an admin approved a different amount, else {@code amount_minor}. Amounts are santim.
 */
@Service
@RequiredArgsConstructor
public class BillingReportService {

    static final ZoneId ZONE = ZoneId.of("Africa/Addis_Ababa");
    /** Longest report range: about ten years. */
    static final int MAX_RANGE_DAYS = 3660;
    static final int MAX_EXPORT_ROWS = 100_000;

    /** Amount received for a payment row aliased {@code p}. */
    static final String RECEIVED = "COALESCE(p.received_amount_minor, p.amount_minor)";
    private static final String LOCAL_PAID = "(p.paid_at AT TIME ZONE 'Africa/Addis_Ababa')";

    /** Period start label per grouping. Weeks start on Monday and are labelled by that Monday's date. */
    private static final Map<String, String> PERIOD_SQL = Map.of(
            "day", "to_char(" + LOCAL_PAID + "::date, 'YYYY-MM-DD')",
            "week", "to_char(date_trunc('week', " + LOCAL_PAID + ")::date, 'YYYY-MM-DD')",
            "month", "to_char(" + LOCAL_PAID + ", 'YYYY-MM')",
            "year", "to_char(" + LOCAL_PAID + ", 'YYYY')");

    private final JdbcTemplate jdbc;

    /** Inclusive Addis Ababa calendar days, and the matching half-open instant range. */
    record Range(LocalDate from, LocalDate to, Timestamp start, Timestamp end) {}

    static Range range(String fromRaw, String toRaw) {
        LocalDate to = parse(toRaw, LocalDate.now(ZONE));
        LocalDate from = parse(fromRaw, to.minusDays(29));
        if (from.isAfter(to)) throw new BadRequestException("from must not be after to");
        if (from.plusDays(MAX_RANGE_DAYS).isBefore(to)) {
            throw new BadRequestException("range is limited to " + MAX_RANGE_DAYS + " days");
        }
        return new Range(from, to,
                Timestamp.from(from.atStartOfDay(ZONE).toInstant()),
                Timestamp.from(to.plusDays(1).atStartOfDay(ZONE).toInstant()));
    }

    static String groupBy(String raw) {
        String g = raw == null || raw.isBlank() ? "day" : raw.trim().toLowerCase(Locale.ROOT);
        if (!PERIOD_SQL.containsKey(g)) throw new BadRequestException("groupBy must be day, week, month or year");
        return g;
    }

    public Map<String, Object> summary(String fromRaw, String toRaw) {
        return summary(fromRaw, toRaw, null);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> summary(String fromRaw, String toRaw, String groupByRaw) {
        Range r = range(fromRaw, toRaw);
        String group = groupBy(groupByRaw);
        Timestamp start = r.start();
        Timestamp end = r.end();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("from", r.from().toString());
        out.put("to", r.to().toString());
        out.put("timeZone", ZONE.getId());
        out.put("currency", "ETB");
        out.put("groupBy", group);
        out.put("totals", jdbc.queryForMap("""
                SELECT count(*) AS payments, COALESCE(sum(%s), 0) AS "revenueMinor",
                       count(DISTINCT p.user_id) AS payers
                FROM payments p WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?""".formatted(RECEIVED),
                start, end));
        out.put("byPackage", jdbc.queryForList("""
                SELECT sp.id AS "packageId", COALESCE(sp.code, p.subscription_period_snapshot) AS code,
                       count(*) AS payments, sum(%s) AS "revenueMinor"
                FROM payments p LEFT JOIN subscription_packages sp ON sp.id = p.subscription_package_id
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                GROUP BY sp.id, COALESCE(sp.code, p.subscription_period_snapshot)
                ORDER BY "revenueMinor" DESC""".formatted(RECEIVED), start, end));
        out.put("byMethod", jdbc.queryForList("""
                SELECT COALESCE(p.checkout_method, pm.code, p.payment_channel) AS method, p.payment_channel AS channel,
                       count(*) AS payments, sum(%s) AS "revenueMinor"
                FROM payments p LEFT JOIN payment_methods pm ON pm.id = p.payment_method_id
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                GROUP BY 1, 2 ORDER BY "revenueMinor" DESC""".formatted(RECEIVED), start, end));
        out.put("byDay", byPeriod("day", start, end));
        out.put("byPeriod", "day".equals(group) ? out.get("byDay") : byPeriod(group, start, end));
        Map<String, Object> statuses = new LinkedHashMap<>();
        jdbc.query("SELECT status, count(*) FROM payments WHERE created_at >= ? AND created_at < ? GROUP BY status ORDER BY status",
                rs -> { statuses.put(rs.getString(1), rs.getLong(2)); }, start, end);
        out.put("paymentsCreatedByStatus", statuses);
        // Paid = a succeeded payment is linked to access the user has now; everyone else was given it by an admin.
        out.putAll(jdbc.queryForMap("""
                SELECT count(*) AS "activeEntitledUsers",
                       count(*) FILTER (WHERE paid) AS "activePaidUsers",
                       count(*) FILTER (WHERE NOT paid) AS "activeFreeUsers"
                FROM (SELECT e.user_id, bool_or(EXISTS (SELECT 1 FROM payments p
                                                        WHERE p.entitlement_id = e.id AND p.status = 'succeeded')) AS paid
                      FROM entitlements e
                      WHERE e.status = 'active' AND e.deleted_at IS NULL AND e.starts_at <= NOW()
                        AND (e.expires_at IS NULL OR e.expires_at > NOW())
                      GROUP BY e.user_id) u"""));
        out.put("devicesSeen", jdbc.queryForMap("""
                SELECT count(*) FILTER (WHERE last_seen > NOW() - INTERVAL '7 days')  AS "last7Days",
                       count(*) FILTER (WHERE last_seen > NOW() - INTERVAL '30 days') AS "last30Days",
                       count(DISTINCT user_id) FILTER (WHERE last_seen > NOW() - INTERVAL '7 days')  AS "users7Days",
                       count(DISTINCT user_id) FILTER (WHERE last_seen > NOW() - INTERVAL '30 days') AS "users30Days"
                FROM devices WHERE revoked_at IS NULL"""));
        return out;
    }

    /** Rows {@code {date, payments, revenueMinor}}; {@code date} is the period label (see PERIOD_SQL). */
    private List<Map<String, Object>> byPeriod(String group, Timestamp start, Timestamp end) {
        return jdbc.queryForList("""
                SELECT %s AS date, count(*) AS payments, sum(%s) AS "revenueMinor"
                FROM payments p
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                GROUP BY 1 ORDER BY 1""".formatted(PERIOD_SQL.get(group), RECEIVED), start, end);
    }

    /**
     * Paid payments in the range as CSV (UTF-8 with a byte-order mark, so Excel shows Amharic), one row per
     * payment, oldest first. Amounts are in birr.
     */
    @Transactional(readOnly = true)
    public String paidPaymentsCsv(String fromRaw, String toRaw) {
        Range r = range(fromRaw, toRaw);
        StringBuilder csv = new StringBuilder("﻿");
        csv.append("paid_at_addis_ababa,payment_reference,user_phone,user_email,package,channel,method,"
                + "price_birr,received_birr,currency,provider_transaction_id,verification,review_note\r\n");
        int[] rows = {0};
        jdbc.query("""
                SELECT to_char(%s, 'YYYY-MM-DD HH24:MI') AS paid, p.payment_reference, u.phone_number, u.email,
                       COALESCE(sp.code, p.subscription_period_snapshot) AS package, p.payment_channel,
                       COALESCE(pm.display_name, p.checkout_method, pm.code) AS method,
                       p.amount_minor, %s AS received, p.currency, p.provider_transaction_id,
                       p.verification_mode, p.review_note
                FROM payments p
                LEFT JOIN users u ON u.id = p.user_id
                LEFT JOIN subscription_packages sp ON sp.id = p.subscription_package_id
                LEFT JOIN payment_methods pm ON pm.id = p.payment_method_id
                WHERE p.status = 'succeeded' AND p.paid_at >= ? AND p.paid_at < ?
                ORDER BY p.paid_at, p.id
                LIMIT %d""".formatted(LOCAL_PAID, RECEIVED, MAX_EXPORT_ROWS + 1), rs -> {
            if (++rows[0] > MAX_EXPORT_ROWS) {
                throw new BadRequestException("More than " + MAX_EXPORT_ROWS + " payments: choose a shorter range");
            }
            csv.append(String.join(",",
                    cell(rs.getString("paid")), cell(rs.getString("payment_reference")),
                    cell(rs.getString("phone_number")), cell(rs.getString("email")),
                    cell(rs.getString("package")), cell(rs.getString("payment_channel")),
                    cell(rs.getString("method")), birr(rs.getLong("amount_minor")), birr(rs.getLong("received")),
                    cell(rs.getString("currency")), cell(rs.getString("provider_transaction_id")),
                    cell(rs.getString("verification_mode")), cell(rs.getString("review_note"))));
            csv.append("\r\n");
        }, r.start(), r.end());
        return csv.toString();
    }

    static String birr(long minor) {
        return BigDecimal.valueOf(minor, 2).toPlainString();
    }

    /**
     * One CSV cell: quoted when needed, and text that a spreadsheet would run as a formula
     * (starting with = + - @ or a tab/CR) gets a leading apostrophe.
     */
    static String cell(String v) {
        if (v == null || v.isEmpty()) return "";
        String s = v;
        char c = s.charAt(0);
        if (c == '=' || c == '+' || c == '-' || c == '@' || c == '\t' || c == '\r') s = "'" + s;
        if (s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r")) {
            s = "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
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
