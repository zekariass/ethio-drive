package com.habeshadrive.theorytest.module.contentpack.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.content.domain.ContentRelease;
import com.habeshadrive.theorytest.module.contentpack.service.ContentReleaseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.concurrent.TimeUnit;

/** Offline content packs (CONTRACT §4). Public. */
@RestController
@RequestMapping("/api/v1/content")
@RequiredArgsConstructor
@Tag(name = "Content packs (public)")
public class ContentPackController {

    private final ContentReleaseService releases;

    @GetMapping("/manifest")
    @Operation(summary = "Latest pack for a language (falls back to am). ETag = \"<lang>-<version>\"; If-None-Match → 304")
    public ResponseEntity<ApiResponse<Map<String, Object>>> manifest(
            @RequestParam(required = false) String lang,
            @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        ContentRelease r = releases.latest(lang)
                .orElseThrow(() -> new ResourceNotFoundException("No content release has been published yet"));
        String etag = "\"" + r.getLang() + "-" + r.getVersion() + "\"";
        if (ifNoneMatch != null && (ifNoneMatch.contains(etag) || ifNoneMatch.trim().equals("*"))) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).build();
        }
        return ResponseEntity.ok().eTag(etag).cacheControl(CacheControl.noCache())
                .body(ApiResponse.success(releases.manifest(r)));
    }

    @GetMapping("/packs/{lang}/{version}")
    @Operation(summary = "The gzipped pack JSON (Content-Type application/gzip); version may end in .json.gz")
    public ResponseEntity<byte[]> pack(@PathVariable String lang, @PathVariable String version) {
        String v = version.replace(".json.gz", "").replace(".json", "");
        int n;
        try {
            n = Integer.parseInt(v);
        } catch (NumberFormatException e) {
            throw new ResourceNotFoundException("Content pack " + lang + "/" + version + " not found");
        }
        byte[] bytes = releases.packBytes(lang, n);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/gzip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + lang + "-" + n + ".json.gz\"")
                .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
                .body(bytes);
    }
}
