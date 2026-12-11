package com.habeshadrive.theorytest.module.license;

import com.habeshadrive.theorytest.module.license.crypto.Ed25519Jws;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.util.Base64;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Lease signing. The fixed vector below is published in _handoff/BE-3.md so the mobile verifier
 * (@noble/ed25519) can test against exactly the same bytes. The key is RFC 8032 §7.1 TEST 1.
 */
class Ed25519JwsTest {

    static final String SEED_HEX = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";
    static final String RFC_PUBLIC_HEX = "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
    static final String KID = "test-vector-1";
    static final String PAYLOAD = "{\"sub\":\"00000000-0000-4000-8000-000000000001\",\"did\":\"00000000-0000-4000-8000-000000000002\","
            + "\"premium\":true,\"ent\":[{\"pkg\":\"6_MONTH\",\"exp\":\"2027-06-11T00:00:00Z\"}],"
            + "\"free\":{\"topicIds\":[1],\"bookIds\":[2],\"mockTests\":1,\"mockTestsUsed\":0},"
            + "\"iat\":1765440000,\"lease_until\":1766649600,\"srv_time\":1765440000,\"jti\":\"00000000-0000-4000-8000-000000000003\"}";
    static final String EXPECTED_TOKEN = "eyJhbGciOiJFZERTQSIsImtpZCI6InRlc3QtdmVjdG9yLTEiLCJ0eXAiOiJKV1QifQ.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwM"
            + "DAwMDEiLCJkaWQiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDIiLCJwcmVtaXVtIjp0cnVlLCJlbnQiOlt7InBrZyI6IjZfTU9OVEgiL"
            + "CJleHAiOiIyMDI3LTA2LTExVDAwOjAwOjAwWiJ9XSwiZnJlZSI6eyJ0b3BpY0lkcyI6WzFdLCJib29rSWRzIjpbMl0sIm1vY2tUZXN0cyI6MSwibW9ja1Rlc"
            + "3RzVXNlZCI6MH0sImlhdCI6MTc2NTQ0MDAwMCwibGVhc2VfdW50aWwiOjE3NjY2NDk2MDAsInNydl90aW1lIjoxNzY1NDQwMDAwLCJqdGkiOiIwMDAwMDAwM"
            + "C0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDMifQ.UBBDT4AEAgrEHfPydhZfVHmbwa5ALlWYEHrZZJrhyxWB20VQFz3bEfX9GEUUD4xlzfJ-5IAwqLBblns8FkbNAQ";

    @Test
    void seedRebuildsTheRfcPublicKey() {
        KeyPair kp = Ed25519Jws.fromSeed(HexFormat.of().parseHex(SEED_HEX));
        assertThat(HexFormat.of().formatHex(Ed25519Jws.rawPublicKey(kp.getPublic()))).isEqualTo(RFC_PUBLIC_HEX);
    }

    @Test
    void pkcs8RoundTrip() {
        byte[] seed = HexFormat.of().parseHex(SEED_HEX);
        String b64 = Base64.getEncoder().encodeToString(Ed25519Jws.pkcs8FromSeed(seed));
        KeyPair kp = Ed25519Jws.fromPkcs8(b64);
        assertThat(Ed25519Jws.seedOf(kp.getPrivate())).isEqualTo(seed);
        // the JDK's own encoding parses too
        KeyPair fresh = Ed25519Jws.generate();
        KeyPair again = Ed25519Jws.fromPkcs8(Base64.getEncoder().encodeToString(fresh.getPrivate().getEncoded()));
        assertThat(Ed25519Jws.rawPublicKey(again.getPublic())).isEqualTo(Ed25519Jws.rawPublicKey(fresh.getPublic()));
    }

    @Test
    void fixedVectorIsDeterministicAndVerifies() {
        KeyPair kp = Ed25519Jws.fromSeed(HexFormat.of().parseHex(SEED_HEX));
        String token = Ed25519Jws.sign(kp.getPrivate(), KID, PAYLOAD);
        assertThat(token).isEqualTo(EXPECTED_TOKEN);
        String[] parts = token.split("\\.");
        assertThat(new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8))
                .isEqualTo("{\"alg\":\"EdDSA\",\"kid\":\"test-vector-1\",\"typ\":\"JWT\"}");
        assertThat(Ed25519Jws.payloadJson(token)).isEqualTo(PAYLOAD);
        assertThat(Ed25519Jws.verify(token, HexFormat.of().parseHex(RFC_PUBLIC_HEX))).isTrue();
    }

    @Test
    void tamperedTokenOrWrongKeyFails() {
        KeyPair kp = Ed25519Jws.generate();
        String token = Ed25519Jws.sign(kp.getPrivate(), "k", "{\"premium\":false}");
        byte[] pub = Ed25519Jws.rawPublicKey(kp.getPublic());
        assertThat(Ed25519Jws.verify(token, pub)).isTrue();
        String forged = token.split("\\.")[0] + "." + Ed25519Jws.b64("{\"premium\":true}".getBytes(StandardCharsets.UTF_8))
                + "." + token.split("\\.")[2];
        assertThat(Ed25519Jws.verify(forged, pub)).isFalse();
        assertThat(Ed25519Jws.verify(token, Ed25519Jws.rawPublicKey(Ed25519Jws.generate().getPublic()))).isFalse();
        assertThat(Ed25519Jws.verify("a.b", pub)).isFalse();
    }
}
