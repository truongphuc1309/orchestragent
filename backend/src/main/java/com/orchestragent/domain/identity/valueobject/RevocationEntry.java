package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.policy.TokenLifetimes;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

/** What the blacklist holds for one token: why, and for a rotation, when. */
public record RevocationEntry(RevocationReason reason, Instant rotatedAt) {

    public RevocationEntry {
        Objects.requireNonNull(reason);
        if ((reason == RevocationReason.ROTATED) != (rotatedAt != null)) {
            throw new IllegalArgumentException("Only a rotation has a time");
        }
    }

    public static RevocationEntry rotated(Instant at) {
        return new RevocationEntry(RevocationReason.ROTATED, at);
    }

    public static RevocationEntry of(RevocationReason reason) {
        return new RevocationEntry(reason, null);
    }

    /** Stored form: {@code logout}, {@code revoked} or {@code rotated:<epoch ms>}. */
    public String encode() {
        return switch (reason) {
            case LOGOUT -> "logout";
            case REVOKED -> "revoked";
            case ROTATED -> "rotated:" + rotatedAt.toEpochMilli();
        };
    }

    public static Optional<RevocationEntry> decode(String value) {
        if (value == null) {
            return Optional.empty();
        }
        if (value.equals("logout")) {
            return Optional.of(of(RevocationReason.LOGOUT));
        }
        if (value.startsWith("rotated:")) {
            try {
                return Optional.of(rotated(Instant.ofEpochMilli(Long.parseLong(value.substring(8)))));
            } catch (NumberFormatException e) {
                return Optional.of(of(RevocationReason.REVOKED));
            }
        }
        return Optional.of(of(RevocationReason.REVOKED));
    }

    /**
     * A second rotation of the same token: a race between parallel requests when it comes within the allowance of
     * the first, else a replay of a token that was already used.
     */
    public boolean isRecentRotation(Instant now) {
        return reason == RevocationReason.ROTATED
                && !now.isAfter(rotatedAt.plus(TokenLifetimes.ROTATION_ALLOWANCE));
    }
}
