package com.habeshadrive.theorytest.module.license.crypto;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.spec.NamedParameterSpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Compact JWS with alg EdDSA (Ed25519, RFC 8037), built on the JDK only.
 * <pre>
 * token = b64url(header) "." b64url(payload) "." b64url(Ed25519(signingInput))
 * header = {"alg":"EdDSA","kid":"&lt;kid&gt;","typ":"JWT"}   (exactly this byte order)
 * </pre>
 * Ed25519 signatures are deterministic, so a fixed key + payload gives a fixed token (test vector).
 */
public final class Ed25519Jws {

    /** DER prefix of an X.509 SubjectPublicKeyInfo for Ed25519; the raw 32-byte key follows. */
    private static final byte[] X509_PREFIX = HexFormat.of().parseHex("302a300506032b6570032100");
    /** DER prefix of a PKCS#8 PrivateKeyInfo (v1) for Ed25519; the raw 32-byte seed follows. */
    private static final byte[] PKCS8_PREFIX = HexFormat.of().parseHex("302e020100300506032b657004220420");

    private static final Base64.Encoder B64URL = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64URL_DEC = Base64.getUrlDecoder();

    private Ed25519Jws() { }

    public static String header(String kid) {
        return "{\"alg\":\"EdDSA\",\"kid\":\"" + kid.replace("\\", "\\\\").replace("\"", "\\\"") + "\",\"typ\":\"JWT\"}";
    }

    /** Signs {@code payloadJson} (already serialized, UTF-8) and returns the compact token. */
    public static String sign(PrivateKey key, String kid, String payloadJson) {
        String signingInput = b64(header(kid).getBytes(StandardCharsets.UTF_8)) + "."
                + b64(payloadJson.getBytes(StandardCharsets.UTF_8));
        try {
            Signature s = Signature.getInstance("Ed25519");
            s.initSign(key);
            s.update(signingInput.getBytes(StandardCharsets.US_ASCII));
            return signingInput + "." + b64(s.sign());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Ed25519 signing failed", e);
        }
    }

    /** True when the token's signature verifies against the raw 32-byte public key and alg is EdDSA. */
    public static boolean verify(String token, byte[] rawPublicKey) {
        String[] parts = token.split("\\.");
        if (parts.length != 3) return false;
        try {
            String header = new String(B64URL_DEC.decode(parts[0]), StandardCharsets.UTF_8);
            if (!header.contains("\"alg\":\"EdDSA\"")) return false;
            Signature s = Signature.getInstance("Ed25519");
            s.initVerify(publicKeyFromRaw(rawPublicKey));
            s.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
            return s.verify(B64URL_DEC.decode(parts[2]));
        } catch (Exception e) {
            return false;
        }
    }

    /** Decoded payload JSON of a compact token (no verification). */
    public static String payloadJson(String token) {
        String[] parts = token.split("\\.");
        if (parts.length != 3) throw new IllegalArgumentException("not a compact JWS");
        return new String(B64URL_DEC.decode(parts[1]), StandardCharsets.UTF_8);
    }

    // ------------------------------------------------------------------ keys

    public static KeyPair generate() {
        try {
            return KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Ed25519 not available", e);
        }
    }

    /**
     * Rebuilds the full key pair from a 32-byte seed (the Ed25519 private key). The JDK has no
     * "public from private" API, but its generator reads exactly the seed from the SecureRandom.
     */
    public static KeyPair fromSeed(byte[] seed) {
        if (seed == null || seed.length != 32) throw new IllegalArgumentException("Ed25519 seed must be 32 bytes");
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance("Ed25519");
            g.initialize(NamedParameterSpec.ED25519, new FixedRandom(seed));
            KeyPair kp = g.generateKeyPair();
            if (!Arrays.equals(seedOf(kp.getPrivate()), seed)) {
                throw new IllegalStateException("JDK Ed25519 generator did not use the given seed");
            }
            return kp;
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Ed25519 not available", e);
        }
    }

    /** Parses base64 (standard or url) PKCS#8 and returns the full key pair. */
    public static KeyPair fromPkcs8(String base64Pkcs8) {
        byte[] der = decodeAnyBase64(base64Pkcs8.trim());
        try {
            PrivateKey pk = KeyFactory.getInstance("Ed25519").generatePrivate(new PKCS8EncodedKeySpec(der));
            return fromSeed(seedOf(pk));
        } catch (GeneralSecurityException e) {
            throw new IllegalArgumentException("LICENSE_SIGNING_PRIVATE_KEY is not a valid Ed25519 PKCS#8 key", e);
        }
    }

    /** The raw 32-byte seed inside a PKCS#8 Ed25519 key. */
    public static byte[] seedOf(PrivateKey key) {
        byte[] der = key.getEncoded();
        if (der.length < 32) throw new IllegalArgumentException("unexpected Ed25519 private key encoding");
        // v1 PKCS#8: prefix (16 bytes) + seed (32). v2 adds the public key after the seed.
        if (der.length >= PKCS8_PREFIX.length + 32
                && Arrays.equals(Arrays.copyOf(der, PKCS8_PREFIX.length - 2), Arrays.copyOf(PKCS8_PREFIX, PKCS8_PREFIX.length - 2))) {
            return Arrays.copyOfRange(der, PKCS8_PREFIX.length, PKCS8_PREFIX.length + 32);
        }
        // Fallback: search for the OCTET STRING (04 20) holding the seed.
        for (int i = 0; i + 34 <= der.length; i++) {
            if (der[i] == 0x04 && der[i + 1] == 0x20) return Arrays.copyOfRange(der, i + 2, i + 34);
        }
        throw new IllegalArgumentException("cannot find Ed25519 seed");
    }

    public static byte[] pkcs8FromSeed(byte[] seed) {
        byte[] out = Arrays.copyOf(PKCS8_PREFIX, PKCS8_PREFIX.length + 32);
        System.arraycopy(seed, 0, out, PKCS8_PREFIX.length, 32);
        return out;
    }

    /** Raw 32-byte public key (the last 32 bytes of the X.509 encoding). */
    public static byte[] rawPublicKey(PublicKey key) {
        byte[] der = key.getEncoded();
        return Arrays.copyOfRange(der, der.length - 32, der.length);
    }

    public static PublicKey publicKeyFromRaw(byte[] raw) throws GeneralSecurityException {
        if (raw.length != 32) throw new IllegalArgumentException("Ed25519 public key must be 32 bytes");
        byte[] der = Arrays.copyOf(X509_PREFIX, X509_PREFIX.length + 32);
        System.arraycopy(raw, 0, der, X509_PREFIX.length, 32);
        return KeyFactory.getInstance("Ed25519").generatePublic(new X509EncodedKeySpec(der));
    }

    public static String b64(byte[] bytes) {
        return B64URL.encodeToString(bytes);
    }

    public static byte[] decodeAnyBase64(String s) {
        String t = s.replaceAll("\\s", "");
        if (t.contains("-") || t.contains("_")) return Base64.getUrlDecoder().decode(t);
        return Base64.getDecoder().decode(t);
    }

    /** SecureRandom that returns a fixed byte sequence (only used to rebuild a key pair from its seed). */
    private static final class FixedRandom extends SecureRandom {
        private final byte[] bytes;
        private int pos;

        FixedRandom(byte[] bytes) {
            this.bytes = bytes.clone();
        }

        @Override
        public void nextBytes(byte[] out) {
            for (int i = 0; i < out.length; i++) {
                out[i] = bytes[pos++ % bytes.length];
            }
        }
    }
}
