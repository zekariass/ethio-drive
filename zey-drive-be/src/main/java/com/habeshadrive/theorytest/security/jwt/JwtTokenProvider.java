package com.habeshadrive.theorytest.security.jwt;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
public class JwtTokenProvider {

    /**
     * Token type claim. Access and refresh tokens share one signing key, so without this a 30-day
     * refresh token would also work as a bearer token on every API. Tokens issued before this claim
     * existed carry no "typ": an old access token always has a "role" claim, an old refresh token never
     * does, and {@link #typeOf(Claims)} uses that to classify them (no one is signed out by the change).
     */
    static final String TYPE_CLAIM = "typ";
    public static final String TYPE_ACCESS = "access";
    static final String TYPE_REFRESH = "refresh";
    /** Sign-in session id (a row in refresh_tokens). Logout and refresh use it; absent on guest and older tokens. */
    public static final String SESSION_CLAIM = "sid";

    @Value("${app.jwt.secret}")
    private String jwtSecret;
    
    @Value("${app.jwt.access-token-expiration}")
    private long accessTokenExpiration;
    
    @Value("${app.jwt.refresh-token-expiration}")
    private long refreshTokenExpiration;
    
    /**
     * Fail at startup, not on the first login, when JWT_SECRET is missing or too short:
     * HS256 needs at least 256 bits (32 bytes) of key material.
     */
    @jakarta.annotation.PostConstruct
    void validateSecret() {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                    "JWT_SECRET must be set to at least 32 bytes (e.g. `openssl rand -hex 48`).");
        }
    }

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
    }
    
    public String generateAccessToken(UUID userId, String email, String role, 
                                     Long activeJurisdictionId, boolean emailVerified) {
        return generateAccessToken(userId, email, role, activeJurisdictionId, emailVerified, "email", false);
    }

    public String generateAccessToken(UUID userId, String email, String role,
                                     Long activeJurisdictionId, boolean emailVerified,
                                     String authProvider, boolean isGuest) {
        return generateAccessToken(userId, email, role, activeJurisdictionId, emailVerified, authProvider, isGuest, null);
    }

    public String generateAccessToken(UUID userId, String email, String role,
                                     Long activeJurisdictionId, boolean emailVerified,
                                     String authProvider, boolean isGuest, String sessionId) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + accessTokenExpiration);

        return Jwts.builder()
                .subject(userId.toString())
                .claim(TYPE_CLAIM, TYPE_ACCESS)
                .claim(SESSION_CLAIM, sessionId)
                .claim("email", email)
                .claim("role", role)
                .claim("activeJurisdictionId", activeJurisdictionId)
                .claim("emailVerified", emailVerified)
                .claim("auth_provider", authProvider)
                .claim("is_guest", isGuest)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(getSigningKey())
                .compact();
    }
    
    /** Refresh token without a session: only for guests, whose sessions live in guest_sessions. */
    public String generateRefreshToken(UUID userId) {
        return generateRefreshToken(userId, null);
    }

    public String generateRefreshToken(UUID userId, String sessionId) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + refreshTokenExpiration);

        return Jwts.builder()
                .subject(userId.toString())
                .claim(TYPE_CLAIM, TYPE_REFRESH)
                .claim(SESSION_CLAIM, sessionId)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(getSigningKey())
                .compact();
    }
    
    public UUID getUserIdFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        
        return UUID.fromString(claims.getSubject());
    }
    
    public String getEmailFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        
        return claims.get("email", String.class);
    }
    
    public String getRoleFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        
        return claims.get("role", String.class);
    }
    
    public UUID getUserIdFromExpiredToken(String token) {
        try {
            Jwts.parser()
                    .verifyWith(getSigningKey())
                    .build()
                    .parseSignedClaims(token);
            return getUserIdFromToken(token);
        } catch (ExpiredJwtException ex) {
            return UUID.fromString(ex.getClaims().getSubject());
        } catch (Exception ex) {
            return null;
        }
    }

    /** True if the token is a validly signed, unexpired access token (the only kind the API accepts as Bearer). */
    public boolean isAccessToken(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token).getPayload();
            return TYPE_ACCESS.equals(typeOf(claims));
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    /**
     * True if the token is a validly signed refresh token. Expiry is not checked here: the refresh flow
     * decides what an expired token may still do (guest session recovery).
     */
    public boolean isRefreshToken(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token).getPayload();
            return TYPE_REFRESH.equals(typeOf(claims));
        } catch (ExpiredJwtException ex) {
            return TYPE_REFRESH.equals(typeOf(ex.getClaims()));
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    /** The session id in a validly signed token, expired or not; null if absent or the signature is bad. */
    public String getSessionId(String token) {
        Claims claims = claimsAllowExpired(token);
        return claims == null ? null : claims.get(SESSION_CLAIM, String.class);
    }

    /** The session id of the bearer token in an Authorization header value; null if there is none. */
    public String getSessionIdFromHeader(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return null;
        }
        return getSessionId(authHeader.substring(7));
    }

    /** When a validly signed token (expired or not) was issued; null if unknown or the signature is bad. */
    public java.time.Instant getIssuedAt(String token) {
        Claims claims = claimsAllowExpired(token);
        return claims == null || claims.getIssuedAt() == null ? null : claims.getIssuedAt().toInstant();
    }

    /**
     * Claims of a validly signed token even if it has expired (null if the signature or format is bad).
     * Used where an expired token may still identify its owner, e.g. to end the session on logout.
     */
    public Claims claimsAllowExpired(String token) {
        try {
            return Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token).getPayload();
        } catch (ExpiredJwtException ex) {
            return ex.getClaims();
        } catch (JwtException | IllegalArgumentException ex) {
            return null;
        }
    }

    public static String typeOf(Claims claims) {
        if (claims == null) return null;
        String type = claims.get(TYPE_CLAIM, String.class);
        if (type != null) return type;
        // Issued before the "typ" claim: only access tokens carried a role.
        return claims.get("role") != null ? TYPE_ACCESS : TYPE_REFRESH;
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser()
                    .verifyWith(getSigningKey())
                    .build()
                    .parseSignedClaims(token);
            return true;
        } catch (SecurityException ex) {
            log.error("Invalid JWT signature");
        } catch (MalformedJwtException ex) {
            log.error("Invalid JWT token");
        } catch (ExpiredJwtException ex) {
            log.error("Expired JWT token");
        } catch (UnsupportedJwtException ex) {
            log.error("Unsupported JWT token");
        } catch (IllegalArgumentException ex) {
            log.error("JWT claims string is empty");
        }
        return false;
    }
}
