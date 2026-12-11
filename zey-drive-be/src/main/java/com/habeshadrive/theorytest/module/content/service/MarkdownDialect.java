package com.habeshadrive.theorytest.module.content.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The restricted Markdown dialect of CONTRACT §2.1, used for section bodies and explanations:
 * headings ##..####, paragraphs, **bold**, *italic*, - / 1. lists, GFM pipe tables (cells may contain {@code <br>}),
 * images {@code ![alt](media:key)}, > notes, --- dividers (not on the first line). Nothing else.
 */
public final class MarkdownDialect {

    private static final Pattern IMAGE = Pattern.compile("!\\[([^\\]]*)]\\(([^)\\s]*)\\)");
    private static final Pattern LINK = Pattern.compile("(?<!!)\\[[^\\]]*]\\([^)]*\\)");
    private static final Pattern HTML_TAG = Pattern.compile("<\\s*/?\\s*([a-zA-Z][a-zA-Z0-9]*)[^>]*>");
    private static final Pattern HEADING = Pattern.compile("^(#+)\\s");
    private static final Pattern TABLE_SEPARATOR = Pattern.compile("^\\|?\\s*:?-{3,}:?\\s*(\\|\\s*:?-{3,}:?\\s*)*\\|?\\s*$");

    private MarkdownDialect() {
    }

    /** Problems found, as human-readable reasons with line numbers. Empty = valid. */
    public static List<String> validate(String md, Predicate<String> mediaExists) {
        List<String> errors = new ArrayList<>();
        if (md == null || md.isBlank()) {
            return errors;
        }
        String[] lines = md.replace("\r\n", "\n").split("\n", -1);
        boolean firstContent = true;
        boolean inFence = false;
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];
            String t = line.trim();
            int n = i + 1;
            if (t.startsWith("```") || t.startsWith("~~~")) {
                errors.add("line " + n + ": code blocks are not allowed");
                inFence = !inFence;
                continue;
            }
            if (t.isEmpty()) {
                continue;
            }
            Matcher h = HEADING.matcher(t);
            if (h.find()) {
                int level = h.group(1).length();
                if (level < 2 || level > 4) {
                    errors.add("line " + n + ": only ##, ### and #### headings are allowed");
                }
            } else if (t.startsWith("#")) {
                errors.add("line " + n + ": a heading needs a space after the #");
            }
            if (t.matches("^-{3,}$") || t.matches("^\\*{3,}$")) {
                if (firstContent) {
                    errors.add("line " + n + ": a --- divider cannot be the first line");
                }
            }
            boolean tableRow = t.startsWith("|");
            Matcher tag = HTML_TAG.matcher(t);
            while (tag.find()) {
                String name = tag.group(1).toLowerCase();
                if (!"br".equals(name)) {
                    errors.add("line " + n + ": HTML <" + name + "> is not allowed");
                } else if (!tableRow) {
                    errors.add("line " + n + ": <br> is only allowed inside table cells");
                }
            }
            Matcher img = IMAGE.matcher(t);
            while (img.find()) {
                String target = img.group(2);
                if (!target.startsWith("media:")) {
                    errors.add("line " + n + ": images must use media:<key>, got '" + target + "'");
                } else {
                    String key = target.substring("media:".length());
                    if (key.isBlank()) {
                        errors.add("line " + n + ": empty media key");
                    } else if (mediaExists != null && !mediaExists.test(key)) {
                        errors.add("line " + n + ": media '" + key + "' does not exist");
                    }
                }
            }
            if (LINK.matcher(IMAGE.matcher(t).replaceAll("")).find()) {
                errors.add("line " + n + ": links are not allowed");
            }
            firstContent = false;
        }
        if (inFence) {
            errors.add("unclosed code block");
        }
        return errors;
    }

    /** Media keys referenced as ![..](media:key). */
    public static Set<String> mediaKeys(String md) {
        Set<String> keys = new LinkedHashSet<>();
        if (md == null) {
            return keys;
        }
        Matcher m = IMAGE.matcher(md);
        while (m.find()) {
            String target = m.group(2);
            if (target.startsWith("media:") && target.length() > 6) {
                keys.add(target.substring(6));
            }
        }
        return keys;
    }

    /**
     * The teaser: the first plain paragraph (skipping headings, blank lines, dividers, tables and images-only lines).
     * Falls back to the first non-empty block.
     */
    public static String firstParagraph(String md) {
        if (md == null || md.isBlank()) {
            return "";
        }
        String[] lines = md.replace("\r\n", "\n").split("\n");
        StringBuilder sb = new StringBuilder();
        for (String line : lines) {
            String t = line.trim();
            boolean skip = t.startsWith("#") || t.startsWith("|") || t.matches("^-{3,}$")
                    || IMAGE.matcher(t).replaceAll("").isBlank();
            if (sb.length() == 0) {
                if (t.isEmpty() || skip) {
                    continue;
                }
                sb.append(line.strip());
            } else {
                if (t.isEmpty() || t.startsWith("#") || t.startsWith("|")) {
                    break;
                }
                sb.append('\n').append(line.strip());
            }
        }
        return sb.toString();
    }

    /** Number of table data rows (excluding header and separator rows). */
    public static int tableRows(String md) {
        if (md == null) {
            return 0;
        }
        int rows = 0;
        boolean inTable = false;
        boolean afterSeparator = false;
        for (String line : md.replace("\r\n", "\n").split("\n")) {
            String t = line.trim();
            if (t.startsWith("|")) {
                if (!inTable) {
                    inTable = true;
                    afterSeparator = false;
                    continue; // header
                }
                if (TABLE_SEPARATOR.matcher(t).matches()) {
                    afterSeparator = true;
                    continue;
                }
                if (afterSeparator) {
                    rows++;
                }
            } else {
                inTable = false;
            }
        }
        return rows;
    }

    /** Character count of the body outside tables (prose used for the coverage target). */
    public static int proseLength(String md) {
        if (md == null) {
            return 0;
        }
        int len = 0;
        for (String line : md.replace("\r\n", "\n").split("\n")) {
            String t = line.trim();
            if (!t.startsWith("|") && !t.isEmpty()) {
                len += t.length();
            }
        }
        return len;
    }
}
