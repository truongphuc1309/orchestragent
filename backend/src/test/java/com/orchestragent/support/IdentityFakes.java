package com.orchestragent.support;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.PollOutcome;
import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.exception.RevocationUnavailableException;
import com.orchestragent.domain.identity.interfaces.gateway.ITokenCodec;
import com.orchestragent.domain.identity.interfaces.repository.IDeviceRequestStore;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.identity.interfaces.repository.IRevocationStore;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.valueobject.Bio;
import com.orchestragent.domain.identity.valueobject.DisplayName;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.identity.valueobject.RevocationEntry;
import com.orchestragent.domain.identity.valueobject.TokenClaims;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** In-memory fakes of the identity ports, for application tests without Spring, Postgres or Redis. */
public final class IdentityFakes {

    private IdentityFakes() {
    }

    /** Tokens are opaque labels; the claims stay in memory. */
    public static final class FakeCodec implements ITokenCodec {
        private final Map<String, TokenClaims> issued = new HashMap<>();
        private int next;

        @Override
        public String encode(TokenClaims claims) {
            String token = "token-" + (++next);
            issued.put(token, claims);
            return token;
        }

        @Override
        public Optional<TokenClaims> decode(String token) {
            return Optional.ofNullable(issued.get(token));
        }
    }

    public static final class InMemoryRevocations implements IRevocationStore {
        public final Map<UUID, RevocationEntry> tokens = new HashMap<>();
        public final Map<UUID, Duration> ttls = new HashMap<>();
        public final List<UUID> families = new ArrayList<>();
        public boolean down;

        private void check() {
            if (down) {
                throw new RevocationUnavailableException(new IllegalStateException("down"));
            }
        }

        @Override
        public boolean isRevoked(UUID jti, UUID familyId) {
            check();
            return tokens.containsKey(jti) || families.contains(familyId);
        }

        @Override
        public boolean isFamilyRevoked(UUID familyId) {
            check();
            return families.contains(familyId);
        }

        @Override
        public void revokeToken(UUID jti, RevocationReason reason, Duration ttl) {
            check();
            if (!ttl.isZero() && !ttl.isNegative()) {
                tokens.put(jti, RevocationEntry.of(reason));
                ttls.put(jti, ttl);
            }
        }

        @Override
        public void revokeFamily(UUID familyId) {
            check();
            families.add(familyId);
        }

        @Override
        public Optional<RevocationEntry> markRotated(UUID jti, Instant at, Duration ttl) {
            check();
            RevocationEntry existing = tokens.get(jti);
            if (existing != null) {
                return Optional.of(existing);
            }
            tokens.put(jti, RevocationEntry.rotated(at));
            ttls.put(jti, ttl);
            return Optional.empty();
        }
    }

    public static final class InMemoryUsers implements IUserRepository {
        public final Map<UserId, User> rows = new HashMap<>();
        public boolean failAvatarChanges;

        @Override
        public Optional<User> findById(UserId id) {
            return Optional.ofNullable(rows.get(id));
        }

        @Override
        public Optional<User> findByGoogleSubject(String googleSubject) {
            return rows.values().stream().filter(u -> u.googleSubject().equals(googleSubject)).findFirst();
        }

        @Override
        public List<User> findAllById(java.util.Collection<UserId> ids) {
            return ids.stream().distinct().map(rows::get).filter(java.util.Objects::nonNull).toList();
        }

        @Override
        public User save(User user) {
            User existing = findByGoogleSubject(user.googleSubject()).orElse(null);
            User saved = existing == null ? user
                    : new User(existing.id(), existing.googleSubject(), user.email(), existing.displayName(),
                    existing.bio(), existing.avatar(), existing.createdAt());
            rows.put(saved.id(), saved);
            return saved;
        }

        @Override
        public void updateProfile(UserId id, ProfileChange change) {
            rows.computeIfPresent(id, (key, u) -> new User(u.id(), u.googleSubject(), u.email(),
                    change.displayName().map(DisplayName::value).orElse(u.displayName()),
                    change.bio().map(Bio::value).orElse(u.bio()), u.avatar(), u.createdAt()));
        }

        @Override
        public Optional<Avatar> replaceAvatar(UserId id, Optional<Avatar> avatar) {
            if (failAvatarChanges) {
                throw new IllegalStateException("database down");
            }
            User u = rows.get(id);
            rows.put(id, new User(u.id(), u.googleSubject(), u.email(), u.displayName(), u.bio(), avatar,
                    u.createdAt()));
            return u.avatar();
        }

        public User add(String subject, String email) {
            User u = new User(new UserId(UUID.randomUUID()), subject, email, "Someone", Instant.EPOCH);
            rows.put(u.id(), u);
            return u;
        }
    }

    public static final class InMemoryMachines implements IMachineRepository {
        public final Map<UUID, Machine> rows = new HashMap<>();

        @Override
        public Connected connect(UserId userId, UUID machineId, String hostname, String os, String cliVersion,
                                 UUID familyId, Instant now) {
            Optional<Machine> existing = rows.values().stream()
                    .filter(m -> m.userId().equals(userId) && m.machineId().equals(machineId)).findFirst();
            UUID id = existing.map(Machine::id).orElseGet(UUID::randomUUID);
            Machine saved = new Machine(id, userId, machineId, hostname, os, cliVersion, familyId, now, now);
            rows.put(id, saved);
            return new Connected(saved, existing.map(Machine::familyId));
        }

        @Override
        public Optional<Machine> findById(UUID id) {
            return Optional.ofNullable(rows.get(id));
        }

        @Override
        public Optional<Machine> findByFamily(UUID familyId) {
            return rows.values().stream().filter(m -> m.familyId().equals(familyId)).findFirst();
        }

        @Override
        public List<Machine> listByUser(UserId userId) {
            return rows.values().stream().filter(m -> m.userId().equals(userId)).toList();
        }

        @Override
        public boolean touch(UUID id, UUID familyId, Instant now) {
            Machine m = rows.get(id);
            if (m == null || !m.familyId().equals(familyId)) {
                return false;
            }
            rows.put(id, new Machine(m.id(), m.userId(), m.machineId(), m.hostname(), m.os(), m.cliVersion(),
                    m.familyId(), m.connectedAt(), now));
            return true;
        }

        @Override
        public void delete(UUID id) {
            rows.remove(id);
        }
    }

    /** Uses the domain rules of DeviceRequest; the Redis store repeats them in Lua (tested by its IT). */
    public static final class InMemoryDeviceRequests implements IDeviceRequestStore {
        public final Map<String, DeviceRequest> byDevice = new HashMap<>();
        public final Map<String, String> userToDevice = new HashMap<>();

        @Override
        public void create(String deviceCodeHash, String userCodeHash, DeviceRequest request, Duration ttl) {
            byDevice.put(deviceCodeHash, request);
            userToDevice.put(userCodeHash, deviceCodeHash);
        }

        @Override
        public Optional<DeviceRequest> findByUserCode(String userCodeHash) {
            return Optional.ofNullable(userToDevice.get(userCodeHash)).map(byDevice::get);
        }

        @Override
        public DeviceRequest approve(String userCodeHash, UserId by, Instant now) {
            String device = userToDevice.get(userCodeHash);
            DeviceRequest r = Optional.ofNullable(device).map(byDevice::get).orElseThrow(DeviceRequest::notFound);
            DeviceRequest approved = r.approve(by, now);
            byDevice.put(device, approved);
            return approved;
        }

        @Override
        public DeviceRequest deny(String userCodeHash, Instant now) {
            String device = userToDevice.get(userCodeHash);
            DeviceRequest r = Optional.ofNullable(device).map(byDevice::get).orElseThrow(DeviceRequest::notFound);
            DeviceRequest denied = r.deny(now);
            byDevice.put(device, denied);
            return denied;
        }

        @Override
        public Optional<DeviceRequest.PollResult> poll(String deviceCodeHash, Instant now) {
            DeviceRequest r = byDevice.get(deviceCodeHash);
            if (r == null) {
                return Optional.empty();
            }
            DeviceRequest.PollResult result = r.poll(now);
            if (result.usesUpTheRequest() || result.outcome() == PollOutcome.EXPIRED) {
                byDevice.remove(deviceCodeHash);
                userToDevice.values().remove(deviceCodeHash);
            } else {
                byDevice.put(deviceCodeHash, result.request());
            }
            return Optional.of(result);
        }
    }

    public static final class InMemoryRateLimiter implements IRateLimiter {
        public final Map<String, Integer> counts = new HashMap<>();

        @Override
        public void hit(String rule, String key, int limit, Duration window) {
            int n = counts.merge(rule + ":" + key, 1, Integer::sum);
            if (n > limit) {
                throw new DomainException(ErrorKind.RATE_LIMITED, "rate_limited", "Too many", window);
            }
        }

        @Override
        public boolean isExhausted(String rule, String key, int limit) {
            return counts.getOrDefault(rule + ":" + key, 0) >= limit;
        }
    }
}
