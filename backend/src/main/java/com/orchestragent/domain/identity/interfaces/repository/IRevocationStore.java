package com.orchestragent.domain.identity.interfaces.repository;

import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.exception.RevocationUnavailableException;
import com.orchestragent.domain.identity.valueobject.RevocationEntry;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Tokens and families that must no longer pass. Entries expire by themselves (every entry has a time to live).
 * Implementations throw {@link RevocationUnavailableException} when they cannot answer: callers must then refuse,
 * never let the request through.
 */
public interface IRevocationStore {

    /** True when the token or its whole family is revoked. One round trip. */
    boolean isRevoked(UUID jti, UUID familyId);

    /** True when the whole family is revoked (the token itself may be blacklisted for other reasons). */
    boolean isFamilyRevoked(UUID familyId);

    /** Blacklists one token for {@code ttl}; nothing is stored when the ttl is zero. */
    void revokeToken(UUID jti, RevocationReason reason, Duration ttl);

    /** Revokes every token of a family. */
    void revokeFamily(UUID familyId);

    /**
     * Marks a refresh token as rotated at {@code at}, only if nothing is recorded for it yet. Returns empty when this
     * call made the mark (the caller owns the rotation), else what was already recorded.
     */
    Optional<RevocationEntry> markRotated(UUID jti, Instant at, Duration ttl);
}
