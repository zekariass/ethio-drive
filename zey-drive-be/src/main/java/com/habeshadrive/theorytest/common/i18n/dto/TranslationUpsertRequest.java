package com.habeshadrive.theorytest.common.i18n.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * Body of {@code PUT /api/v1/admin/{entity}/{id}/translations/{lang}}.
 * {@code fields} uses the entity's field names (e.g. {"name": "...", "description": "..."}).
 * {@code status} defaults to "published" (draft | machine | reviewed | published).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TranslationUpsertRequest {
    private String status;
    private Map<String, String> fields;
}
