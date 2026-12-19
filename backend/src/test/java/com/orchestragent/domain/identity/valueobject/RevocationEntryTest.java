package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.identity.enums.RevocationReason;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class RevocationEntryTest {

    private static final Instant T = Instant.parse("2026-12-13T10:00:00Z");

    @Test
    void storedFormsReadBack() {
        assertThat(RevocationEntry.decode(RevocationEntry.rotated(T).encode())).contains(RevocationEntry.rotated(T));
        assertThat(RevocationEntry.decode("logout")).contains(RevocationEntry.of(RevocationReason.LOGOUT));
        assertThat(RevocationEntry.decode("revoked")).contains(RevocationEntry.of(RevocationReason.REVOKED));
        assertThat(RevocationEntry.decode("rotated:nonsense")).contains(RevocationEntry.of(RevocationReason.REVOKED));
        assertThat(RevocationEntry.decode(null)).isEmpty();
    }

    @Test
    void aSecondRotationWithinTenSecondsIsARaceAndLaterAReplay() {
        RevocationEntry rotated = RevocationEntry.rotated(T);
        assertThat(rotated.isRecentRotation(T.plusSeconds(10))).isTrue();
        assertThat(rotated.isRecentRotation(T.plusSeconds(11))).isFalse();
        assertThat(RevocationEntry.of(RevocationReason.LOGOUT).isRecentRotation(T)).isFalse();
    }
}
