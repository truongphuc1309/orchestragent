package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.TokenType;
import com.orchestragent.domain.identity.policy.TokenLifetimes;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * What a sign-in token says. {@code jti} identifies this token (the key of the blacklist), {@code familyId} is fixed
 * from the sign-in or the CLI login and shared by every rotated token, {@code machineId} is the machines row of a
 * machine token (null for web tokens).
 */
public record TokenClaims(
        UserId userId,
        Audience audience,
        TokenType type,
        UUID jti,
        UUID familyId,
        UUID machineId,
        Instant issuedAt,
        Instant expiresAt) {

    public TokenClaims {
        Objects.requireNonNull(userId);
        Objects.requireNonNull(audience);
        Objects.requireNonNull(type);
        Objects.requireNonNull(jti);
        Objects.requireNonNull(familyId);
        Objects.requireNonNull(issuedAt);
        Objects.requireNonNull(expiresAt);
        if (audience == Audience.MACHINE && machineId == null) {
            throw new IllegalArgumentException("A machine token names its machine");
        }
        if (audience == Audience.WEB && machineId != null) {
            throw new IllegalArgumentException("A web token names no machine");
        }
        if (!expiresAt.isAfter(issuedAt)) {
            throw new IllegalArgumentException("A token expires after it is issued");
        }
    }

    public static TokenClaims issue(UserId userId, Audience audience, TokenType type, UUID familyId,
                                    UUID machineId, Instant now, UUID jti) {
        return new TokenClaims(userId, audience, type, jti, familyId, machineId, now, now.plus(TokenLifetimes.of(type)));
    }

    public Optional<UUID> machine() {
        return Optional.ofNullable(machineId);
    }

    /** Expired once {@code now} is past the expiry plus the clock leeway. */
    public boolean isExpiredAt(Instant now) {
        return now.isAfter(expiresAt.plus(TokenLifetimes.CLOCK_LEEWAY));
    }

    /** Issued in the future beyond the clock leeway: not a token of ours, or a clock gone wrong. */
    public boolean isIssuedAfter(Instant now) {
        return issuedAt.isAfter(now.plus(TokenLifetimes.CLOCK_LEEWAY));
    }

    /** How long a blacklist entry for this token must live: until the token could no longer pass anyway. */
    public Duration timeLeft(Instant now) {
        Duration left = Duration.between(now, expiresAt.plus(TokenLifetimes.CLOCK_LEEWAY));
        return left.isNegative() ? Duration.ZERO : left;
    }

    public boolean is(Audience expectedAudience, TokenType expectedType) {
        return audience == expectedAudience && type == expectedType;
    }
}
