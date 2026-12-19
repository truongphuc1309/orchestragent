package com.orchestragent.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.TokenType;
import com.orchestragent.domain.identity.valueobject.TokenClaims;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JwtTokenCodecTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef-test";
    private final JwtTokenCodec codec = new JwtTokenCodec(SECRET, "http://localhost:5173");

    private static TokenClaims machineAccess() {
        return TokenClaims.issue(new UserId(UUID.randomUUID()), Audience.MACHINE, TokenType.ACCESS, UUID.randomUUID(),
                UUID.randomUUID(), Instant.now().truncatedTo(ChronoUnit.SECONDS), UUID.randomUUID());
    }

    @Test
    void aTokenReadsBackWithEveryClaim() {
        TokenClaims claims = machineAccess();
        assertThat(codec.decode(codec.encode(claims))).contains(claims);
    }

    @Test
    void theHeaderNamesTheAlgorithmAndTheKey() {
        String header = new String(Base64.getUrlDecoder().decode(codec.encode(machineAccess()).split("\\.")[0]),
                StandardCharsets.UTF_8);
        assertThat(header).contains("\"alg\":\"HS256\"").contains("\"kid\":\"1\"");
    }

    @Test
    void anotherKeyOrIssuerIsRefused() {
        String token = codec.encode(machineAccess());
        assertThat(new JwtTokenCodec("another-secret-another-secret-another", "http://localhost:5173").decode(token))
                .isEmpty();
        assertThat(new JwtTokenCodec(SECRET, "https://elsewhere.example").decode(token)).isEmpty();
    }

    @Test
    void aChangedPayloadOrAnUnsignedTokenIsRefused() {
        String[] parts = codec.encode(machineAccess()).split("\\.");
        String otherPayload = Base64.getUrlEncoder().withoutPadding().encodeToString(
                ("{\"sub\":\"" + UUID.randomUUID() + "\"}").getBytes(StandardCharsets.UTF_8));
        assertThat(codec.decode(parts[0] + "." + otherPayload + "." + parts[2])).isEmpty();
        String none = Base64.getUrlEncoder().withoutPadding().encodeToString("{\"alg\":\"none\"}".getBytes(StandardCharsets.UTF_8));
        assertThat(codec.decode(none + "." + parts[1] + ".")).isEmpty();
        assertThat(codec.decode("garbage")).isEmpty();
        assertThat(codec.decode(null)).isEmpty();
    }
}
