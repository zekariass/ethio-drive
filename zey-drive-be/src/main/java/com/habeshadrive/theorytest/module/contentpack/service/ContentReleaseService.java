package com.habeshadrive.theorytest.module.contentpack.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.storage.StorageService;
import com.habeshadrive.theorytest.common.util.CurrentUser;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import com.habeshadrive.theorytest.module.content.domain.ContentRelease;
import com.habeshadrive.theorytest.module.content.domain.MediaAsset;
import com.habeshadrive.theorytest.module.content.repository.ContentReleaseRepository;
import com.habeshadrive.theorytest.module.content.repository.MediaAssetRepository;
import com.habeshadrive.theorytest.module.content.service.MediaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.zip.GZIPOutputStream;

/**
 * Content releases (CONTRACT §4): builds a pack per content-enabled language (always including am), gzips it,
 * stores it at {@code packs/<lang>/<version>.json.gz} and records {@code content_releases}; serves the manifest
 * and the pack bytes; exports an uncompressed bundle for the mobile app.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ContentReleaseService {

    private static final ObjectMapper JSON = new ObjectMapper();

    private final PackBuilder packBuilder;
    private final ContentReleaseRepository releaseRepository;
    private final LanguageRepository languageRepository;
    private final MediaAssetRepository mediaAssetRepository;
    private final MediaService mediaService;
    private final StorageService storage;

    @Value("${app.backend-base-url:http://localhost:8085}")
    private String backendBaseUrl;

    @Value("${content.min-app-version:1.0.0}")
    private String minAppVersion;

    public static String storageKey(String lang, int version) {
        return "packs/" + lang + "/" + version + ".json.gz";
    }

    /** Languages that get a pack: every is_content_enabled language plus am. */
    public List<String> packLanguages() {
        List<String> langs = new ArrayList<>();
        langs.add("am");
        for (Language l : languageRepository.findByIsContentEnabledTrueAndDeletedAtIsNullOrderBySortOrderAsc()) {
            if (!langs.contains(l.getCode())) {
                langs.add(l.getCode());
            }
        }
        return langs;
    }

    @Transactional
    public List<ContentRelease> publish(String notes) {
        int version = releaseRepository.findAll().stream().mapToInt(ContentRelease::getVersion).max().orElse(0) + 1;
        List<ContentRelease> out = new ArrayList<>();
        for (String lang : packLanguages()) {
            PackBuilder.Built built = packBuilder.build(lang, version);
            byte[] gz = gzip(toJson(built.pack(), false));
            String key = storageKey(lang, version);
            storage.put(key, gz, "application/gzip");
            ContentRelease r = ContentRelease.builder()
                    .version(version).lang(lang).publishedAt(Instant.now()).publishedBy(CurrentUser.idOrNull())
                    .sha256(MediaService.sha256(gz)).sizeBytes((long) gz.length).storageKey(key).notes(notes)
                    .media(mediaList(built.mediaKeys())).minAppVersion(minAppVersion)
                    .build();
            out.add(releaseRepository.save(r));
            log.info("Content release v{} [{}]: {} bytes, {} media", version, lang, gz.length, r.getMedia().size());
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<ContentRelease> list() {
        List<ContentRelease> all = new ArrayList<>(releaseRepository.findAll());
        all.sort(Comparator.comparing(ContentRelease::getVersion).reversed().thenComparing(ContentRelease::getLang));
        return all;
    }

    /** Latest release for the language, else the latest am release. */
    @Transactional(readOnly = true)
    public Optional<ContentRelease> latest(String lang) {
        String l = lang == null || lang.isBlank() ? "am" : lang.trim().toLowerCase(Locale.ROOT);
        return releaseRepository.findFirstByLangOrderByVersionDesc(l)
                .or(() -> releaseRepository.findFirstByLangOrderByVersionDesc("am"));
    }

    public Map<String, Object> manifest(ContentRelease r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("version", r.getVersion());
        m.put("lang", r.getLang());
        String pub = storage.publicUrl(r.getStorageKey());
        m.put("packUrl", pub != null ? pub
                : backendBaseUrl.replaceAll("/+$", "") + "/api/v1/content/packs/" + r.getLang() + "/" + r.getVersion());
        m.put("sha256", r.getSha256());
        m.put("size", r.getSizeBytes());
        m.put("mediaBaseUrl", mediaService.mediaBaseUrl());
        m.put("media", r.getMedia());
        m.put("minAppVersion", r.getMinAppVersion() != null ? r.getMinAppVersion() : minAppVersion);
        m.put("publishedAt", r.getPublishedAt().toString());
        return m;
    }

    @Transactional(readOnly = true)
    public byte[] packBytes(String lang, int version) {
        ContentRelease r = releaseRepository.findByVersionAndLang(version, lang)
                .orElseThrow(() -> new ResourceNotFoundException("Content pack " + lang + " v" + version + " not found"));
        return storage.get(r.getStorageKey())
                .orElseThrow(() -> new ResourceNotFoundException("Content pack file " + r.getStorageKey() + " is missing"));
    }

    /**
     * Writes {@code pack-<lang>.json} (uncompressed) and {@code media/<key>} for every referenced media file
     * into {@code dir} (bundled into zey-drive-mobile/assets/content/). Version = latest release of the language, or 0.
     */
    @Transactional(readOnly = true)
    public Path exportBundle(Path dir, String lang) {
        int version = releaseRepository.findFirstByLangOrderByVersionDesc(lang).map(ContentRelease::getVersion).orElse(0);
        PackBuilder.Built built = packBuilder.build(lang, version);
        try {
            Files.createDirectories(dir);
            Path file = dir.resolve("pack-" + lang + ".json");
            Files.write(file, toJson(built.pack(), true));
            int copied = 0;
            for (String key : built.mediaKeys()) {
                Optional<byte[]> bytes = mediaService.bytes(key);
                if (bytes.isEmpty()) {
                    log.warn("Media {} is referenced but missing in storage", key);
                    continue;
                }
                Path target = dir.resolve("media").resolve(key).normalize();
                if (!target.startsWith(dir.resolve("media").normalize())) {
                    continue;
                }
                Files.createDirectories(target.getParent());
                Files.write(target, bytes.get());
                copied++;
            }
            log.info("Exported {} (version {}) and {} media files to {}", file.getFileName(), version, copied, dir);
            return file;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private List<Map<String, Object>> mediaList(Set<String> keys) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String key : keys) {
            Optional<MediaAsset> a = mediaAssetRepository.findByKey(key);
            if (a.isEmpty()) {
                log.warn("Pack references unknown media {}", key);
                continue;
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("key", key);
            m.put("sha256", a.get().getSha256());
            m.put("size", a.get().getSizeBytes());
            out.add(m);
        }
        return out;
    }

    static byte[] toJson(Object o, boolean pretty) {
        try {
            return pretty ? JSON.copy().enable(SerializationFeature.INDENT_OUTPUT).writeValueAsBytes(o) : JSON.writeValueAsBytes(o);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static byte[] gzip(byte[] data) {
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            try (GZIPOutputStream gz = new GZIPOutputStream(bos)) {
                gz.write(data);
            }
            return bos.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
