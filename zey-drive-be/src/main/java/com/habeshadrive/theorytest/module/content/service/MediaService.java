package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.storage.StorageService;
import com.habeshadrive.theorytest.module.content.domain.MediaAsset;
import com.habeshadrive.theorytest.module.content.repository.MediaAssetRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Media assets keyed by path (e.g. {@code signs/1.1.1/1.png}). Bytes go to {@link StorageService} under
 * {@code media/<key>}; metadata (mime, size, sha256, width, height) goes to {@code media_assets}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MediaService {

    public static final Pattern KEY = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._\\-]*(/[A-Za-z0-9][A-Za-z0-9._\\-]*)*$");
    private static final Map<String, String> MIME = Map.of(
            "png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg", "webp", "image/webp",
            "gif", "image/gif", "svg", "image/svg+xml");

    private final MediaAssetRepository mediaAssetRepository;
    private final StorageService storage;

    @Value("${app.backend-base-url:http://localhost:8085}")
    private String backendBaseUrl;

    public static boolean validKey(String key) {
        return key != null && KEY.matcher(key).matches() && !key.contains("..");
    }

    public static String mimeFor(String key) {
        String ext = key.contains(".") ? key.substring(key.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        return MIME.get(ext);
    }

    public static String sha256(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public static String storageKey(String mediaKey) {
        return "media/" + mediaKey;
    }

    /** Stores (or re-stores when changed) one media file and upserts its media_assets row. */
    @Transactional
    public MediaAsset store(String key, byte[] data) {
        if (!validKey(key)) {
            throw new BadRequestException("Invalid media key '" + key + "' (use letters, digits, . _ - and /)");
        }
        String mime = mimeFor(key);
        if (mime == null) {
            throw new BadRequestException("Unsupported media type for '" + key + "' (png, jpg, webp, gif, svg)");
        }
        String sha = sha256(data);
        MediaAsset asset = mediaAssetRepository.findByKey(key).orElse(null);
        boolean unchanged = asset != null && sha.equals(asset.getSha256())
                && storage.provider().equals(asset.getStorage()) && storage.exists(storageKey(key));
        if (!unchanged) {
            storage.put(storageKey(key), data, mime);
        }
        if (asset == null) {
            asset = MediaAsset.builder().key(key).build();
        }
        asset.setMime(mime);
        asset.setSha256(sha);
        asset.setSizeBytes((long) data.length);
        asset.setStorage(storage.provider());
        int[] wh = dimensions(data);
        asset.setWidth(wh == null ? null : wh[0]);
        asset.setHeight(wh == null ? null : wh[1]);
        return mediaAssetRepository.save(asset);
    }

    public Optional<MediaAsset> find(String key) {
        return key == null || key.isBlank() ? Optional.empty() : mediaAssetRepository.findByKey(key);
    }

    /** media key → MediaAsset or 400. */
    public MediaAsset require(String key) {
        return find(key).orElseThrow(() -> new BadRequestException("Media '" + key + "' does not exist; upload it first"));
    }

    /** Base URL clients prepend to media keys. */
    public String mediaBaseUrl() {
        String pub = storage.publicUrl(storageKey(""));
        if (pub != null) {
            return pub.endsWith("/") ? pub : pub + "/";
        }
        return backendBaseUrl.replaceAll("/+$", "") + "/media/";
    }

    public String url(MediaAsset asset) {
        return asset == null ? null : mediaBaseUrl() + asset.getKey();
    }

    public String url(String key) {
        return key == null ? null : mediaBaseUrl() + key;
    }

    public Optional<byte[]> bytes(String key) {
        return storage.get(storageKey(key));
    }

    private static int[] dimensions(byte[] data) {
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(data));
            return img == null ? null : new int[]{img.getWidth(), img.getHeight()};
        } catch (Exception e) {
            return null;
        }
    }

}
