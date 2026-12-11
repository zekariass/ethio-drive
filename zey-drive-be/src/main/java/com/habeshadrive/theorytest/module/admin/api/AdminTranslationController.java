package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.i18n.TranslationService;
import com.habeshadrive.theorytest.common.i18n.dto.TranslationCoverageResponse;
import com.habeshadrive.theorytest.common.i18n.dto.TranslationUpsertRequest;
import com.habeshadrive.theorytest.common.i18n.dto.TranslationView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Generic translation workbench API for every translatable entity.
 * Entities: questions, options, explanations, tips, categories, licence-categories, traffic-signs,
 * traffic-sign-categories, books, book-sections, subscription-packages.
 */
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Translations", description = "Per-language text of content entities")
@PreAuthorize("hasRole('ADMIN')")
public class AdminTranslationController {

    private static final String ENTITY = "{entity:questions|options|explanations|tips|categories|licence-categories|"
            + "traffic-signs|traffic-sign-categories|books|book-sections|subscription-packages}";

    private final TranslationService translationService;

    @GetMapping("/" + ENTITY + "/{id}/translations")
    @Operation(summary = "List translations of an item (every language, with status and isStale)")
    public ResponseEntity<ApiResponse<List<TranslationView>>> list(@PathVariable String entity, @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(translationService.list(entity, id)));
    }

    @GetMapping("/" + ENTITY + "/{id}/translations/{lang}")
    @Operation(summary = "Get one language of an item")
    public ResponseEntity<ApiResponse<TranslationView>> get(@PathVariable String entity, @PathVariable Long id,
                                                            @PathVariable String lang) {
        TranslationView view = translationService.list(entity, id).stream()
                .filter(v -> v.getLang().equals(lang)).findFirst()
                .orElseThrow(() -> new com.habeshadrive.theorytest.common.exception.ResourceNotFoundException(
                        "Unknown language: " + lang));
        return ResponseEntity.ok(ApiResponse.success(view));
    }

    @PutMapping("/" + ENTITY + "/{id}/translations/{lang}")
    @Operation(summary = "Create or update one language", description = "Body: { \"status\": \"published\", \"fields\": { ... } }")
    public ResponseEntity<ApiResponse<TranslationView>> put(@PathVariable String entity, @PathVariable Long id,
                                                            @PathVariable String lang,
                                                            @RequestBody TranslationUpsertRequest request) {
        return ResponseEntity.ok(ApiResponse.success(translationService.put(entity, id, lang, request)));
    }

    @PutMapping("/" + ENTITY + "/{id}/translations")
    @Operation(summary = "Create or update several languages",
            description = "Body: { \"am\": { \"name\": \"...\" }, \"om\": { \"name\": \"...\", \"status\": \"machine\" } }")
    public ResponseEntity<ApiResponse<List<TranslationView>>> putAll(@PathVariable String entity, @PathVariable Long id,
                                                                     @RequestBody Map<String, Map<String, Object>> body) {
        return ResponseEntity.ok(ApiResponse.success(translationService.putAll(entity, id, body)));
    }

    @DeleteMapping("/" + ENTITY + "/{id}/translations/{lang}")
    @Operation(summary = "Delete one (non-source) language")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable String entity, @PathVariable Long id,
                                                    @PathVariable String lang) {
        translationService.delete(entity, id, lang);
        return ResponseEntity.ok(ApiResponse.success());
    }

    @GetMapping("/translations/coverage")
    @Operation(summary = "Translation coverage per entity type and language")
    public ResponseEntity<ApiResponse<TranslationCoverageResponse>> coverage() {
        return ResponseEntity.ok(ApiResponse.success(translationService.coverage()));
    }
}
