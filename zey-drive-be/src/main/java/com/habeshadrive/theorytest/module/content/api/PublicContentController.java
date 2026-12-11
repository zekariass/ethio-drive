package com.habeshadrive.theorytest.module.content.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.content.dto.PublicContentDtos.*;
import com.habeshadrive.theorytest.module.content.service.PublicContentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Public content read API (no auth needed; a Bearer token unlocks premium sections when entitled).
 * Every endpoint accepts {@code ?lang=am|om|ti|en} (CONTRACT §1).
 */
@RestController
@RequestMapping("/api/v1/content")
@RequiredArgsConstructor
@Tag(name = "Content (public)")
public class PublicContentController {

    private final PublicContentService service;

    @GetMapping("/topics")
    @Operation(summary = "Topic tree (two levels) with published question counts and isFree")
    public ApiResponse<List<TopicView>> topics(@RequestParam(required = false) Long licenceCategoryId,
                                               @RequestParam(required = false) String lang) {
        return ApiResponse.success(service.topics(licenceCategoryId));
    }

    @GetMapping("/books")
    @Operation(summary = "Book chapters")
    public ApiResponse<List<BookView>> books(@RequestParam(required = false) Long licenceCategoryId,
                                             @RequestParam(required = false) String lang) {
        return ApiResponse.success(service.books(licenceCategoryId));
    }

    @GetMapping("/books/{idOrCode}")
    @Operation(summary = "A chapter with its section tree (titles only; locked = not free and caller not premium)")
    public ApiResponse<BookView> book(@PathVariable String idOrCode,
                                      @RequestParam(required = false) Long licenceCategoryId,
                                      @RequestParam(required = false) String lang) {
        return ApiResponse.success(service.book(idOrCode, licenceCategoryId));
    }

    @GetMapping("/sections/{idOrNumber}")
    @Operation(summary = "Section body (Markdown). Locked sections return only the first paragraph and locked=true")
    public ApiResponse<SectionView> section(@PathVariable String idOrNumber, @RequestParam(required = false) String lang) {
        return ApiResponse.success(service.section(idOrNumber));
    }

    @GetMapping("/traffic-signs")
    @Operation(summary = "Traffic sign categories with their signs")
    public ApiResponse<List<SignCategoryView>> trafficSigns(@RequestParam(required = false) String lang) {
        return ApiResponse.success(service.trafficSigns());
    }

    @GetMapping("/traffic-signs/{id}")
    public ApiResponse<SignView> trafficSign(@PathVariable Long id, @RequestParam(required = false) String lang) {
        return ApiResponse.success(service.trafficSign(id));
    }

    @GetMapping("/licence-categories")
    @Operation(summary = "Licence categories (active, sorted) with published question counts")
    public ApiResponse<List<LicenceCategoryView>> licenceCategories(@RequestParam(required = false) String lang) {
        return ApiResponse.success(service.licenceCategories());
    }

    @GetMapping("/settings")
    @Operation(summary = "maxOptions, freeMockTests, mediaBaseUrl")
    public ApiResponse<SettingsView> settings() {
        return ApiResponse.success(service.settings());
    }
}
