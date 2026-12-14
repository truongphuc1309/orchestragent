package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.TokenType;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class TokenClaimsTest {

    private static final Instant NOW = Instant.parse("2026-12-13T10:00:00Z");
    private static final UserId USER = new UserId(UUID.randomUUID());

    private static TokenClaims web(TokenType type) {
        return TokenClaims.issue(USER, Audience.WEB, type, UUID.randomUUID(), null, NOW, UUID.randomUUID());
    }

    @Test
    void anAccessTokenLastsFifteenMinutesAndARefreshTokenSevenDays() {
        assertThat(web(TokenType.ACCESS).expiresAt()).isEqualTo(NOW.plus(Duration.ofMinutes(15)));
        assertThat(web(TokenType.REFRESH).expiresAt()).isEqualTo(NOW.plus(Duration.ofDays(7)));
    }

    @Test
    void expiryAllowsThirtySecondsOfClockDifference() {
        TokenClaims access = web(TokenType.ACCESS);
        assertThat(access.isExpiredAt(access.expiresAt().plusSeconds(30))).isFalse();
        assertThat(access.isExpiredAt(access.expiresAt().plusSeconds(31))).isTrue();
        assertThat(access.isIssuedAfter(NOW.minusSeconds(30))).isFalse();
        assertThat(access.isIssuedAfter(NOW.minusSeconds(31))).isTrue();
    }

    @Test
    void aBlacklistEntryLivesExactlyAsLongAsTheTokenCouldStillPass() {
        TokenClaims access = web(TokenType.ACCESS);
        assertThat(access.timeLeft(NOW)).isEqualTo(Duration.ofMinutes(15).plusSeconds(30));
        assertThat(access.timeLeft(NOW.plus(Duration.ofMinutes(10)))).isEqualTo(Duration.ofMinutes(5).plusSeconds(30));
        assertThat(access.timeLeft(NOW.plus(Duration.ofHours(1)))).isEqualTo(Duration.ZERO);
    }

    @Test
    void audienceAndTypeMustBothMatch() {
        TokenClaims access = web(TokenType.ACCESS);
        assertThat(access.is(Audience.WEB, TokenType.ACCESS)).isTrue();
        assertThat(access.is(Audience.WEB, TokenType.REFRESH)).isFalse();
        assertThat(access.is(Audience.MACHINE, TokenType.ACCESS)).isFalse();
    }

    @Test
    void aMachineTokenNamesItsMachineAndAWebTokenNone() {
        assertThatThrownBy(() -> TokenClaims.issue(USER, Audience.MACHINE, TokenType.ACCESS, UUID.randomUUID(), null,
                NOW, UUID.randomUUID())).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> TokenClaims.issue(USER, Audience.WEB, TokenType.ACCESS, UUID.randomUUID(),
                UUID.randomUUID(), NOW, UUID.randomUUID())).isInstanceOf(IllegalArgumentException.class);
    }
}
