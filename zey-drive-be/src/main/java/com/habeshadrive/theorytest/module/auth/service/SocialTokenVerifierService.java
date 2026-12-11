package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import lombok.Builder;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import java.time.Instant;

@Slf4j
@Service
public class SocialTokenVerifierService {

    @Value("${app.auth.google.client-id:}")
    private String googleClientId;

    @Value("${app.auth.apple.client-id:}")
    private String appleClientId;

    private static final String GOOGLE_JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs";
    private static final String APPLE_JWKS_URI = "https://appleid.apple.com/auth/keys";
    private static final String GOOGLE_ISSUER = "https://accounts.google.com";
    private static final String APPLE_ISSUER = "https://appleid.apple.com";

    private JwtDecoder googleJwtDecoder;
    private JwtDecoder appleJwtDecoder;

    @PostConstruct
    public void init() {
        try {
            googleJwtDecoder = NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWKS_URI).build();
        } catch (Exception e) {
            log.warn("Could not initialize Google JWT decoder: {}", e.getMessage());
        }
        try {
            appleJwtDecoder = NimbusJwtDecoder.withJwkSetUri(APPLE_JWKS_URI).build();
        } catch (Exception e) {
            log.warn("Could not initialize Apple JWT decoder: {}", e.getMessage());
        }
    }

    public SocialUserInfo verifyGoogleToken(String idToken) {
        if (googleJwtDecoder == null) {
            throw new UnauthorizedException("Google authentication is not configured");
        }

        try {
            Jwt jwt = googleJwtDecoder.decode(idToken);

            String issuer = jwt.getIssuer() != null ? jwt.getIssuer().toString() : "";
            if (!GOOGLE_ISSUER.equals(issuer) && !"accounts.google.com".equals(issuer)) {
                throw new UnauthorizedException("Invalid Google token issuer");
            }

            if (googleClientId != null && !googleClientId.isEmpty()) {
                if (jwt.getAudience() == null || !jwt.getAudience().contains(googleClientId)) {
                    throw new UnauthorizedException("Invalid Google token audience");
                }
            }

            if (jwt.getExpiresAt() != null && jwt.getExpiresAt().isBefore(Instant.now())) {
                throw new UnauthorizedException("Google token has expired");
            }

            String sub = jwt.getSubject();
            String email = jwt.getClaimAsString("email");
            String name = jwt.getClaimAsString("name");
            Boolean emailVerified = jwt.getClaim("email_verified");

            if (sub == null || sub.isEmpty()) {
                throw new UnauthorizedException("Google token missing subject");
            }

            return SocialUserInfo.builder()
                    .providerId(sub)
                    .email(email)
                    .fullName(name)
                    .emailVerified(emailVerified != null && emailVerified)
                    .build();

        } catch (JwtException e) {
            log.error("Failed to verify Google token: {}", e.getMessage());
            throw new UnauthorizedException("Invalid Google ID token");
        }
    }

    public SocialUserInfo verifyAppleToken(String idToken) {
        if (appleJwtDecoder == null) {
            throw new UnauthorizedException("Apple authentication is not configured");
        }

        try {
            Jwt jwt = appleJwtDecoder.decode(idToken);

            String issuer = jwt.getIssuer() != null ? jwt.getIssuer().toString() : "";
            if (!APPLE_ISSUER.equals(issuer)) {
                throw new UnauthorizedException("Invalid Apple token issuer");
            }

            if (appleClientId != null && !appleClientId.isEmpty()) {
                if (jwt.getAudience() == null || !jwt.getAudience().contains(appleClientId)) {
                    throw new UnauthorizedException("Invalid Apple token audience");
                }
            }

            if (jwt.getExpiresAt() != null && jwt.getExpiresAt().isBefore(Instant.now())) {
                throw new UnauthorizedException("Apple token has expired");
            }

            String sub = jwt.getSubject();
            String email = jwt.getClaimAsString("email");
            Boolean emailVerified = jwt.getClaim("email_verified");

            if (sub == null || sub.isEmpty()) {
                throw new UnauthorizedException("Apple token missing subject");
            }

            return SocialUserInfo.builder()
                    .providerId(sub)
                    .email(email)
                    .emailVerified(emailVerified != null && emailVerified)
                    .build();

        } catch (JwtException e) {
            log.error("Failed to verify Apple token: {}", e.getMessage());
            throw new UnauthorizedException("Invalid Apple identity token");
        }
    }

    @Data
    @Builder
    public static class SocialUserInfo {
        private String providerId;
        private String email;
        private String fullName;
        private boolean emailVerified;
    }
}
