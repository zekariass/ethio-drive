package com.habeshadrive.theorytest.module.contentpack.importer;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.habeshadrive.theorytest.module.content.service.ContentValidationException.Issue;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Result of an import: {@code ok}, {@code dryRun}, {@code errors} / {@code warnings} as {file, code, reason},
 * {@code counts} (items found per type) and {@code created} (new rows per type; 0 on dry runs).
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

    /** Human-readable report for the CLI. */
    public String format() {
        StringBuilder sb = new StringBuilder();
        sb.append(dryRun ? "DRY RUN " : "IMPORT ").append(ok ? "OK" : "FAILED").append('\n');
        sb.append("found: ").append(counts).append('\n');
        if (!dryRun && ok) {
            sb.append("created: ").append(created).append(" (others updated)\n");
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
