package com.habeshadrive.theorytest.module.license.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** {@code app.license.*} (CONTRACT §6). */
@Configuration
@ConfigurationProperties(prefix = "app.license")
@Getter
@Setter
public class LicenseProperties {
    /** LICENSE_SIGNING_PRIVATE_KEY: base64 PKCS#8 Ed25519 private key. No default. */
    private String signingPrivateKey;
    /** LICENSE_SIGNING_KEY_ID: the JWS kid. Empty = derived from the public key. */
    private String signingKeyId;
    /** LICENSE_PREVIOUS_PUBLIC_KEYS: "kid1:base64url,kid2:base64url", still published for rotation. */
    private String previousPublicKeys;
    /** Where the dev key pair is kept when no key is configured (non-prod only). */
    private String devKeyFile = "./.dev-license-key";

    public static boolean isSet(String v) {
        return v != null && !v.isBlank() && !v.startsWith("${");
    }
}
