package com.habeshadrive.theorytest.module.contentpack.importer;

import com.habeshadrive.theorytest.module.contentpack.service.ContentReleaseService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

import java.nio.file.Path;

/**
 * Command-line entry points (run with {@code --spring.profiles.active=import}, which disables the web server):
 * <ul>
 *   <li>{@code --content.import.path=<dir> [--content.import.dry-run=true]}: validate (and import) a content folder.
 *       Exit code 1 on validation errors, printed as {@code file :: code :: reason}. Items changed in the back office
 *       are listed as EDITED; to import anyway add {@code --content.import.backoffice-edits=keep} (skip them) or
 *       {@code =replace} (overwrite them).</li>
 *   <li>{@code --content.export-pack=<dir> [--content.export-lang=am]}: write {@code pack-am.json} + {@code media/}
 *       for bundling into the mobile app. Runs after the import when both are given.</li>
 * </ul>
 * Without these properties the runner does nothing.
 */
@Component
@RequiredArgsConstructor
public class ContentCliRunner implements ApplicationRunner {

    private final ContentImportService importService;
    private final ContentReleaseService releaseService;
    private final ConfigurableApplicationContext context;

    @Value("${content.import.path:}")
    private String importPath;

    @Value("${content.import.dry-run:false}")
    private boolean dryRun;

    /** ask (default: refuse when items were changed in the back office), keep or replace. */
    @Value("${content.import.backoffice-edits:ask}")
    private String backofficeEdits;

    @Value("${content.export-pack:}")
    private String exportDir;

    @Value("${content.export-lang:am}")
    private String exportLang;

    @Override
    public void run(ApplicationArguments args) {
        if (importPath.isBlank() && exportDir.isBlank()) {
            return;
        }
        int code = 0;
        try {
            if (!importPath.isBlank()) {
                ImportReport report = importService.importFolder(Path.of(importPath), dryRun,
                        ImportReport.EditsMode.parse(backofficeEdits), Path.of(importPath).toAbsolutePath().normalize().toString());
                System.out.println();
                System.out.println(report.format());
                if (!report.isOk()) {
                    code = 1;
                }
            }
            if (code == 0 && !exportDir.isBlank()) {
                Path file = releaseService.exportBundle(Path.of(exportDir).toAbsolutePath().normalize(), exportLang);
                System.out.println("EXPORTED " + file);
            }
        } catch (RuntimeException e) {
            System.err.println("ERROR " + e.getMessage());
            code = 2;
        }
        int exit = code;
        System.exit(SpringApplication.exit(context, () -> exit));
    }
}
