package com.orchestragent.infrastructure.persistence.identity.cache;

import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.interfaces.repository.IRevocationStore;
import com.orchestragent.domain.identity.policy.TokenLifetimes;
import com.orchestragent.domain.identity.valueobject.RevocationEntry;
import com.orchestragent.infrastructure.persistence.RedisFailures;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/** Keys {@code blacklist:<jti>} and {@code family:<fid>}, each with a time to live (design D3). */
@Component
class RevocationStore implements IRevocationStore {

    private final StringRedisTemplate redis;

    RevocationStore(StringRedisTemplate redis) {
        this.redis = redis;
    }

    static String tokenKey(UUID jti) {
        return "blacklist:" + jti;
    }

    static String familyKey(UUID fid) {
        return "family:" + fid;
    }

    @Override
    public boolean isRevoked(UUID jti, UUID familyId) {
        Long found = RedisFailures.guard(() -> redis.countExistingKeys(List.of(tokenKey(jti), familyKey(familyId))));
        if (found == null) {
            throw new IllegalStateException("Redis gave no answer");
        }
        return found > 0;
    }

    @Override
    public boolean isFamilyRevoked(UUID familyId) {
        return Boolean.TRUE.equals(RedisFailures.guard(() -> redis.hasKey(familyKey(familyId))));
    }

    @Override
    public void revokeToken(UUID jti, RevocationReason reason, Duration ttl) {
        if (ttl.isZero() || ttl.isNegative()) {
            return;
        }
        RedisFailures.run(() -> redis.opsForValue().set(tokenKey(jti), RevocationEntry.of(reason).encode(), ttl));
    }

    @Override
    public void revokeFamily(UUID familyId) {
        RedisFailures.run(() -> redis.opsForValue().set(familyKey(familyId), "revoked", TokenLifetimes.FAMILY_MEMORY));
    }

    /**
     * {@code SET NX} plus the read of what was there, in one step, and only before a deadline taken from Redis's own
     * clock: a mark that reaches Redis late (a slow or paused server, a reconnect replaying queued commands) after the
     * request already answered 503 must not land, or the client's retry with the same token would look like a replay
     * and sign the person out.
     */
    @SuppressWarnings({"unchecked", "rawtypes"})
    private static final RedisScript<List> MARK_ROTATED = RedisScript.of("""
            local t = redis.call('TIME')
            local now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
            if now > tonumber(ARGV[3]) then return {'late'} end
            if redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2]) then return {'set'} end
            local existing = redis.call('GET', KEYS[1])
            if existing then return {'exists', existing} end
            return {'exists', 'revoked'}""", List.class);

    /** Less than the client timeout, so a late script is dropped before the request could have succeeded. */
    private static final long DEADLINE_MILLIS = 1500;

    @Override
    @SuppressWarnings("unchecked")
    public Optional<RevocationEntry> markRotated(UUID jti, Instant at, Duration ttl) {
        Duration life = ttl.isZero() || ttl.isNegative() ? Duration.ofSeconds(1) : ttl;
        String mark = RevocationEntry.rotated(at).encode();
        Long redisNow = RedisFailures.guard(() -> redis.execute((RedisCallback<Long>) c -> c.serverCommands().time()));
        if (redisNow == null) {
            throw new IllegalStateException("Redis gave no time");
        }
        List<Object> reply = RedisFailures.guard(() -> redis.execute(MARK_ROTATED, List.of(tokenKey(jti)), mark,
                String.valueOf(life.toMillis()), String.valueOf(redisNow + DEADLINE_MILLIS)));
        String outcome = reply == null || reply.isEmpty() ? "late" : String.valueOf(reply.getFirst());
        return switch (outcome) {
            case "set" -> Optional.empty();
            case "exists" -> Optional.of(RevocationEntry.decode(String.valueOf(reply.get(1)))
                    .orElse(RevocationEntry.of(RevocationReason.REVOKED)));
            default -> RedisFailures.guard(() -> {
                throw new IllegalStateException("Redis answered too late");
            });
        };
    }
}
