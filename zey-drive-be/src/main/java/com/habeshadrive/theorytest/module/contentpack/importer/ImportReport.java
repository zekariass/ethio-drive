package com.habeshadrive.theorytest.module.contentpack.importer;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.habeshadrive.theorytest.module.content.service.ContentValidationException.Issue;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Result of an import: {@code ok}, {@code dryRun}, {@code errors} / {@code warnings} as {file, code, reason},
 * {@code counts} (items found per type) and {@code created} (new rows per type; 0 on dry runs).
 * {@code backofficeEdits} lists items in the folder whose current version was made in the back office; the import
 * overwrites them only with {@link EditsMode#REPLACE}, skips them with {@link EditsMode#KEEP} ({@code kept}), and
 * otherwise refuses to write. {@code replaced} counts the edits an import overwrote.
 */
@Getter
public class ImportReport {

    private final boolean dryRun;
    @Setter
    private boolean ok;
    private final List<Issue> errors = new ArrayList<>();
    private final List<Issue> warnings = new ArrayList<>();
    private final Map<String, Integer> counts = new LinkedHashMap<>();
    private final Map<String, Integer> created = new LinkedHashMap<>();
    private final List<BackofficeEdit> backofficeEdits = new ArrayList<>();
    private final Map<String, Integer> kept = new LinkedHashMap<>();
    private final Map<String, Integer> replaced = new LinkedHashMap<>();

    /** What an import does with items whose current version was made in the back office. */
    public enum EditsMode {
        /** Refuse to import while there are any (default): the admin must choose. */
        ASK,
        /** Skip those items: the back-office version stays. */
        KEEP,
        /** Overwrite them with the file version. */
        REPLACE;

        /** "ask", "keep" or "replace" (any case); null or blank means ASK. */
        public static EditsMode parse(String value) {
            if (value == null || value.isBlank()) {
                return ASK;
            }
            try {
                return valueOf(value.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("backofficeEdits must be ask, keep or replace");
            }
        }
    }

    /** An item in the folder whose current version was made in the back office (its newest change). */
    public record BackofficeEdit(String type, String code, String file, String action, Instant changedAt,
                                 String changedBy, String changedByRole) {
    }

    /** File being written when a write fails (for error reports). */
    @JsonIgnore
    String currentFile;

    public ImportReport(boolean dryRun) {
        this.dryRun = dryRun;
    }

    void error(String file, String code, String reason) {
        errors.add(new Issue(file, code, reason));
    }

    void warn(String file, String code, String reason) {
        warnings.add(new Issue(file, code, reason));
    }

    void count(String type, int n) {
        counts.put(type, n);
    }

    void created(String type, boolean isNew) {
        created.merge(type, isNew ? 1 : 0, Integer::sum);
    }

    void backofficeEdit(BackofficeEdit e) {
        backofficeEdits.add(e);
    }

    void kept(String type) {
        kept.merge(type, 1, Integer::sum);
    }

    void replaced(String type) {
        replaced.merge(type, 1, Integer::sum);
    }

    /** Human-readable report for the CLI. */
    public String format() {
        StringBuilder sb = new StringBuilder();
        sb.append(dryRun ? "DRY RUN " : "IMPORT ").append(ok ? "OK" : "FAILED").append('\n');
        sb.append("found: ").append(counts).append('\n');
        if (!dryRun && ok) {
            sb.append("created: ").append(created).append(" (others updated)\n");
            if (!kept.isEmpty()) {
                sb.append("kept back-office version (skipped): ").append(kept).append('\n');
            }
            if (!replaced.isEmpty()) {
                sb.append("back-office edits replaced by the files: ").append(replaced).append('\n');
            }
        }
        for (BackofficeEdit e : backofficeEdits) {
            sb.append("EDITED ").append(e.type()).append(' ').append(e.code()).append(" (").append(e.file()).append("): ")
                    .append(e.action()).append(" in the back office")
                    .append(e.changedBy() != null ? " by " + e.changedBy() : "")
                    .append(e.changedByRole() != null ? " (" + e.changedByRole() + ")" : "")
                    .append(" at ").append(e.changedAt()).append('\n');
        }
        if (!backofficeEdits.isEmpty()) {
            sb.append(backofficeEdits.size()).append(" item(s) were changed in the back office. Import with ")
                    .append("--content.import.backoffice-edits=keep (skip them) or =replace (overwrite them).\n");
        }
        for (Issue w : warnings) {
            sb.append("WARN  ").append(w).append('\n');
        }
        for (Issue e : errors) {
            sb.append("ERROR ").append(e).append('\n');
        }
        if (!errors.isEmpty()) {
            sb.append(errors.size()).append(" error(s); nothing was imported.\n");
        }
        return sb.toString();
    }
}
