package com.habeshadrive.theorytest.common.storage;

import java.util.Optional;

/**
 * Object storage for content media and packs. Keys are '/'-separated paths:
 * {@code media/<media key>} (e.g. media/signs/1.1.1/1.png) and {@code packs/<lang>/<version>.json.gz}.
 * Selected with {@code storage.provider=local|r2} (default local).
 */
public interface StorageService {

    /** "local" or "r2" (stored in media_assets.storage). */
    String provider();

    void put(String key, byte[] data, String contentType);

    Optional<byte[]> get(String key);

    boolean exists(String key);

    /** Removes an object; nothing happens when it is not there. */
    void delete(String key);

    /**
     * Public URL of a stored object when it is served directly (CDN / public bucket), otherwise null and the
     * caller falls back to the API (packs) or the local /media/** handler.
     */
    String publicUrl(String key);
}
