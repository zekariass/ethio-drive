package com.habeshadrive.theorytest.security.jwt;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Access and refresh tokens share one signing key, so the "typ" claim is what keeps a refresh token
 * from working as a bearer token. Tokens issued before the claim existed must still be told apart.
 */
class JwtTokenProviderTest {

    private static final String SECRET = "test-secret-test-secret-test-secret-0123456789";
    private static final long FIFTEEN_MIN = 15 * 60 * 1000L;
    private static final long THIRTY_DAYS = 30L * 24 * 60 * 60 * 1000L;

    private JwtTokenProvider provider;
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        provider = new JwtTokenProvider();
        ReflectionTestUtils.setField(provider, "jwtSecret", SECRET);
        ReflectionTestUtils.setField(provider, "accessTokenExpiration", FIFTEEN_MIN);
        ReflectionTestUtils.setField(provider, "refreshTokenExpiration", THIRTY_DAYS);
    }

    private static SecretKey key(String secret) {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    private String access() {
        return provider.generateAccessToken(userId, "a@example.com", "student", 1L, true, "email", false);
    }

    @Test
    @DisplayName("A new access token is an access token and not a refresh token")
    void newAccessToken() {
        String token = access();
        assertThat(provider.validateToken(token)).isTrue();
        assertThat(provider.isAccessToken(token)).isTrue();
        assertThat(provider.isRefreshToken(token)).isFalse();
    }

    @Test
    @DisplayName("A new refresh token is a refresh token and not an access token")
    void newRefreshToken() {
        String token = provider.generateRefreshToken(userId);
        assertThat(provider.validateToken(token)).isTrue();
        assertThat(provider.isRefreshToken(token)).isTrue();
        assertThat(provider.isAccessToken(token)).isFalse();
        assertThat(provider.getUserIdFromToken(token)).isEqualTo(userId);
    }

    @Test
    @DisplayName("An access token issued before the typ claim is still an access token")
    void legacyAccessToken() {
        Date now = new Date();
        String token = Jwts.builder().subject(userId.toString())
                .claim("email", "a@example.com").claim("role", "student")
                .issuedAt(now).expiration(new Date(now.getTime() + FIFTEEN_MIN))
                .signWith(key(SECRET)).compact();
        assertThat(provider.isAccessToken(token)).isTrue();
        assertThat(provider.isRefreshToken(token)).isFalse();
    }

    @Test
    @DisplayName("A refresh token issued before the typ claim still refreshes but is no bearer token")
    void legacyRefreshToken() {
        Date now = new Date();
        String token = Jwts.builder().subject(userId.toString())
                .issuedAt(now).expiration(new Date(now.getTime() + THIRTY_DAYS))
                .signWith(key(SECRET)).compact();
        assertThat(provider.isRefreshToken(token)).isTrue();
        assertThat(provider.isAccessToken(token)).isFalse();
    }

    @Test
    @DisplayName("An expired refresh token is still recognised as one; an expired access token is not accepted")
    void expiredTokens() {
        Date past = new Date(System.currentTimeMillis() - 60_000);
        Date issued = new Date(past.getTime() - 60_000);
        String refresh = Jwts.builder().subject(userId.toString()).claim("typ", "refresh")
                .issuedAt(issued).expiration(past).signWith(key(SECRET)).compact();
        String access = Jwts.builder().subject(userId.toString()).claim("typ", "access").claim("role", "student")
                .issuedAt(issued).expiration(past).signWith(key(SECRET)).compact();

        assertThat(provider.isRefreshToken(refresh)).isTrue();
        assertThat(provider.isAccessToken(access)).isFalse();
        assertThat(provider.isRefreshToken(access)).isFalse();
    }

    @Test
    @DisplayName("Both tokens of a sign-in carry its session id; guest and older tokens carry none")
    void sessionId() {
        String access = provider.generateAccessToken(userId, "a@example.com", "student", 1L, true, "phone", false, "sid-1");
        String refresh = provider.generateRefreshToken(userId, "sid-1");
        assertThat(provider.getSessionId(access)).isEqualTo("sid-1");
        assertThat(provider.getSessionId(refresh)).isEqualTo("sid-1");
        assertThat(provider.isAccessToken(access)).isTrue();
        assertThat(provider.isRefreshToken(refresh)).isTrue();

        assertThat(provider.getSessionId(provider.generateRefreshToken(userId))).isNull();
        assertThat(provider.getSessionId(access())).isNull();
    }

    @Test
    @DisplayName("An expired access token still names its owner and session (for logout); a forged one does not")
    void claimsOfExpiredToken() {
        Date past = new Date(System.currentTimeMillis() - 60_000);
        String expired = Jwts.builder().subject(userId.toString()).claim("typ", "access").claim("role", "student")
                .claim("sid", "sid-9").issuedAt(new Date(past.getTime() - 60_000)).expiration(past)
                .signWith(key(SECRET)).compact();
        assertThat(provider.claimsAllowExpired(expired).getSubject()).isEqualTo(userId.toString());
        assertThat(provider.getSessionId(expired)).isEqualTo("sid-9");

        String forged = Jwts.builder().subject(userId.toString()).claim("sid", "sid-9")
                .signWith(key("another-secret-another-secret-another-secret-01")).compact();
        assertThat(provider.claimsAllowExpired(forged)).isNull();
        assertThat(provider.getSessionId(forged)).isNull();
    }

    @Test
    @DisplayName("Tokens signed with another key are neither kind")
    void foreignKey() {
        Date now = new Date();
        String forged = Jwts.builder().subject(userId.toString()).claim("typ", "access").claim("role", "admin")
                .issuedAt(now).expiration(new Date(now.getTime() + FIFTEEN_MIN))
                .signWith(key("another-secret-another-secret-another-secret-01")).compact();
        assertThat(provider.isAccessToken(forged)).isFalse();
        assertThat(provider.isRefreshToken(forged)).isFalse();
        assertThat(provider.isAccessToken("not-a-jwt")).isFalse();
        assertThat(provider.isRefreshToken("not-a-jwt")).isFalse();
    }
}
