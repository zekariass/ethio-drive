package com.habeshadrive.theorytest.module.license.service;

import com.habeshadrive.theorytest.module.license.config.LicenseProperties;
import com.habeshadrive.theorytest.module.license.crypto.Ed25519Jws;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;

/**
 * Holds the Ed25519 lease-signing key (CONTRACT §6).
 * <ul>
 *   <li>{@code LICENSE_SIGNING_PRIVATE_KEY} (base64 PKCS#8) + {@code LICENSE_SIGNING_KEY_ID} when set.</li>
 *   <li>Otherwise, outside the {@code prod}/{@code production} profile, a dev key pair is generated once and
 *       kept in {@code ./.dev-license-key} (git-ignored); its public key is logged.</li>
 *   <li>In prod without a key, startup fails: an unsigned or throwaway-signed lease must never ship.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class LicenseKeyService {

    public static final String ALG = "EdDSA";

    private final LicenseProperties props;
    private final Environment environment;

    private KeyPair keyPair;
    private String keyId;
    private boolean devKey;

    @PostConstruct
    void init() {
        if (LicenseProperties.isSet(props.getSigningPrivateKey())) {
            keyPair = Ed25519Jws.fromPkcs8(props.getSigningPrivateKey());
            keyId = LicenseProperties.isSet(props.getSigningKeyId()) ? props.getSigningKeyId().trim() : deriveKid(keyPair);
            log.info("Licence signing key loaded from LICENSE_SIGNING_PRIVATE_KEY, kid={}", keyId);
            return;
        }
        if (isProd()) {
            throw new IllegalStateException("LICENSE_SIGNING_PRIVATE_KEY is required in the prod profile");
        }
        loadOrCreateDevKey(Path.of(props.getDevKeyFile()));
        devKey = true;
        log.warn("DEV licence signing key in use (kid={}). Public key (base64url, raw 32 bytes): {}",
                keyId, publicKeyBase64Url());
    }

    private boolean isProd() {
        return Arrays.stream(environment.getActiveProfiles())
                .anyMatch(p -> p.equalsIgnoreCase("prod") || p.equalsIgnoreCase("production"));
    }

    private void loadOrCreateDevKey(Path file) {
        try {
            if (Files.exists(file)) {
                Properties p = new Properties();
                try (InputStream in = Files.newInputStream(file)) {
                    p.load(in);
                }
                keyPair = Ed25519Jws.fromPkcs8(p.getProperty("privateKey"));
                keyId = p.getProperty("keyId", deriveKid(keyPair));
                return;
            }
            keyPair = Ed25519Jws.generate();
            keyId = "dev-" + deriveKid(keyPair);
            Properties p = new Properties();
            p.setProperty("keyId", keyId);
            p.setProperty("privateKey", java.util.Base64.getEncoder().encodeToString(
                    Ed25519Jws.pkcs8FromSeed(Ed25519Jws.seedOf(keyPair.getPrivate()))));
            p.setProperty("publicKey", publicKeyBase64Url());
            if (file.getParent() != null) Files.createDirectories(file.getParent());
            try (OutputStream out = Files.newOutputStream(file)) {
                p.store(out, "Zey Drive DEV licence signing key (git-ignored). Never use in production.");
            }
            log.warn("Generated a DEV licence signing key in {}", file.toAbsolutePath());
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read/write dev licence key file " + file, e);
        }
    }

    /** First 8 bytes of sha256(raw public key), base64url. */
    static String deriveKid(KeyPair kp) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(Ed25519Jws.rawPublicKey(kp.getPublic()));
            return Ed25519Jws.b64(Arrays.copyOf(h, 8));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public String keyId() {
        return keyId;
    }

    public boolean isDevKey() {
        return devKey;
    }

    public String publicKeyBase64Url() {
        return Ed25519Jws.b64(Ed25519Jws.rawPublicKey(keyPair.getPublic()));
    }

    public String sign(String payloadJson) {
        return Ed25519Jws.sign(keyPair.getPrivate(), keyId, payloadJson);
    }

    /** Current key first, then any previous keys from LICENSE_PREVIOUS_PUBLIC_KEYS. */
    public List<Map<String, String>> publicKeys() {
        List<Map<String, String>> keys = new ArrayList<>();
        keys.add(key(keyId, publicKeyBase64Url()));
        if (LicenseProperties.isSet(props.getPreviousPublicKeys())) {
            for (String entry : props.getPreviousPublicKeys().split(",")) {
                String[] kv = entry.trim().split(":", 2);
                if (kv.length == 2 && !kv[0].isBlank() && !kv[1].isBlank() && !kv[0].trim().equals(keyId)) {
                    keys.add(key(kv[0].trim(), kv[1].trim()));
                }
            }
        }
        return keys;
    }

    private static Map<String, String> key(String kid, String pub) {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("keyId", kid);
        m.put("alg", ALG);
        m.put("publicKey", pub);
        return m;
    }
}
