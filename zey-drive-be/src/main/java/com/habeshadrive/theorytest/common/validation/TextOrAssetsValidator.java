package com.habeshadrive.theorytest.common.validation;

import com.habeshadrive.theorytest.module.admin.dto.request.AddOptionRequest;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.multipart.MultipartFile;

@Slf4j
public class TextOrAssetsValidator implements ConstraintValidator<TextOrAssets, AddOptionRequest> {

    @Override
    public boolean isValid(AddOptionRequest request, ConstraintValidatorContext context) {
        log.info(">>>>>>>>>>>>>>>>>> Add option request: {}", request);
        if (request == null) {
            return true; // Let @NotNull handle null checks
        }

        String text = request.getText();
        MultipartFile asset = request.getAsset();

        // Check if text is provided (not null and not blank)
        boolean hasText = text != null && !text.trim().isEmpty();

        // Check if asset is provided (not null and not empty)
        boolean hasAsset = asset != null && !asset.isEmpty();

        log.debug("TextOrAssetsValidator - text: '{}', hasText: {}, asset: {}, hasAsset: {}",
                text, hasText, asset != null ? asset.getOriginalFilename() : "null", hasAsset);

        // At least one must be provided
        return hasText || hasAsset;
    }
}
