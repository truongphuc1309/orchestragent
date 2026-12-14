package com.orchestragent.infrastructure.persistence.identity.cache;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import com.orchestragent.domain.identity.enums.PollOutcome;
import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.interfaces.repository.IDeviceRequestStore;
import com.orchestragent.domain.identity.interfaces.repository.IRevocationStore;
import com.orchestragent.domain.identity.valueobject.ConnectionCode;
import com.orchestragent.domain.identity.valueobject.RevocationEntry;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.support.IntegrationTest;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class RedisStoresIT extends IntegrationTest {

    @Autowired
    IRevocationStore revocations;

    @Autowired
    IDeviceRequestStore devices;

    @Test
    void aBlacklistEntryHasTheTimeToLiveItWasGiven() {
        UUID jti = UUID.randomUUID();
        revocations.revokeToken(jti, RevocationReason.LOGOUT, Duration.ofMinutes(15));
        assertThat(redis.opsForValue().get("blacklist:" + jti)).isEqualTo("logout");
        assertThat(redis.getExpire("blacklist:" + jti)).isBetween(890L, 900L);
        assertThat(revocations.isRevoked(jti, UUID.randomUUID())).isTrue();
        assertThat(revocations.isRevoked(UUID.randomUUID(), UUID.randomUUID())).isFalse();
    }

    @Test
    void aRevokedFamilyIsRememberedSevenDays() {
        UUID fid = UUID.randomUUID();
        revocations.revokeFamily(fid);
        assertThat(redis.getExpire("family:" + fid)).isBetween(604790L, 604800L);
        assertThat(revocations.isRevoked(UUID.randomUUID(), fid)).isTrue();
        assertThat(revocations.isFamilyRevoked(fid)).isTrue();
    }

    @Test
    void onlyOneOfManyParallelRotationsOwnsIt() {
        UUID jti = UUID.randomUUID();
        Instant now = Instant.now();
        long owners = IntStream.range(0, 20)
                .mapToObj(i -> CompletableFuture.supplyAsync(() -> revocations.markRotated(jti, now, Duration.ofDays(7))))
                .toList().stream().map(CompletableFuture::join).filter(java.util.Optional::isEmpty).count();
        assertThat(owners).isEqualTo(1);
        assertThat(revocations.markRotated(jti, now, Duration.ofDays(7))).contains(RevocationEntry.rotated(
                Instant.ofEpochMilli(now.toEpochMilli())));
    }

    private DeviceRequest pending(Instant now) {
        return DeviceRequest.start(UUID.randomUUID(), "host", "linux", "0.1.0", "127.0.0.1",
                ConnectionCode.random(new java.security.SecureRandom()), now, Duration.ofSeconds(5));
    }

    @Test
    void aRequestGoesThroughPendingSlowDownAndApprovedThenIsGone() {
        String device = "d-" + UUID.randomUUID();
        String user = "u-" + UUID.randomUUID();
        Instant t = Instant.now();
        devices.create(device, user, pending(t), Duration.ofMinutes(10));
        assertThat(redis.getExpire("device:" + device)).isBetween(590L, 600L);
        assertThat(redis.getExpire("usercode:" + user)).isBetween(590L, 600L);

        assertThat(devices.poll(device, t.plusSeconds(1)).orElseThrow().outcome()).isEqualTo(PollOutcome.PENDING);
        var slow = devices.poll(device, t.plusSeconds(2)).orElseThrow();
        assertThat(slow.outcome()).isEqualTo(PollOutcome.SLOW_DOWN);
        assertThat(slow.request().interval()).isEqualTo(Duration.ofSeconds(10));

        UserId ada = new UserId(UUID.randomUUID());
        assertThat(devices.approve(user, ada, t.plusSeconds(3)).approvedBy()).isEqualTo(ada);
        assertThatThrownBy(() -> devices.approve(user, ada, t.plusSeconds(4))).extracting("code")
                .isEqualTo("device.not_pending");
        var approved = devices.poll(device, t.plusSeconds(20)).orElseThrow();
        assertThat(approved.outcome()).isEqualTo(PollOutcome.APPROVED);
        assertThat(approved.request().approvedBy()).isEqualTo(ada);
        assertThat(devices.poll(device, t.plusSeconds(40))).isEmpty();
        assertThat(redis.hasKey("usercode:" + user)).isFalse();
    }

    @Test
    void anExpiredOrDeniedRequestEndsAndAnUnknownOneIsEmpty() {
        String device = "d-" + UUID.randomUUID();
        String user = "u-" + UUID.randomUUID();
        Instant t = Instant.now();
        devices.create(device, user, pending(t), Duration.ofMinutes(10));
        devices.deny(user, t);
        assertThat(devices.poll(device, t.plusSeconds(1)).orElseThrow().outcome()).isEqualTo(PollOutcome.DENIED);
        assertThat(devices.poll(device, t.plusSeconds(2))).isEmpty();

        String other = "d-" + UUID.randomUUID();
        devices.create(other, "u-" + UUID.randomUUID(), pending(t), Duration.ofMinutes(10));
        assertThat(devices.poll(other, t.plus(Duration.ofMinutes(10))).orElseThrow().outcome())
                .isEqualTo(PollOutcome.EXPIRED);
        assertThat(devices.poll("nothing", t)).isEmpty();
    }

    @Test
    void approvingTwiceAtOnceSucceedsOnce() {
        String device = "d-" + UUID.randomUUID();
        String user = "u-" + UUID.randomUUID();
        Instant t = Instant.now();
        devices.create(device, user, pending(t), Duration.ofMinutes(10));
        long ok = IntStream.range(0, 10).mapToObj(i -> CompletableFuture.supplyAsync(() -> {
            try {
                devices.approve(user, new UserId(UUID.randomUUID()), t);
                return true;
            } catch (RuntimeException e) {
                return false;
            }
        })).toList().stream().map(CompletableFuture::join).filter(Boolean::booleanValue).count();
        assertThat(ok).isEqualTo(1);
    }
}
