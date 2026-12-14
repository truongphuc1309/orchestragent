package com.orchestragent.application.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.DeviceState;
import com.orchestragent.domain.identity.policy.SignInLimits;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.identity.valueobject.DeviceAuthorization;
import com.orchestragent.domain.identity.valueobject.IAccessCheck;
import com.orchestragent.domain.identity.valueobject.MachineLogin;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.support.IdentityFakes.FakeCodec;
import com.orchestragent.support.IdentityFakes.InMemoryDeviceRequests;
import com.orchestragent.support.IdentityFakes.InMemoryMachines;
import com.orchestragent.support.IdentityFakes.InMemoryRateLimiter;
import com.orchestragent.support.IdentityFakes.InMemoryRevocations;
import com.orchestragent.support.IdentityFakes.InMemoryUsers;
import com.orchestragent.support.MutableClock;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class DeviceAuthorizationServiceTest {

    private final InMemoryDeviceRequests requests = new InMemoryDeviceRequests();
    private final InMemoryMachines machines = new InMemoryMachines();
    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryRevocations revocations = new InMemoryRevocations();
    private final InMemoryRateLimiter limiter = new InMemoryRateLimiter();
    private final MutableClock clock = new MutableClock();
    private final TokenService tokens = new TokenService(new FakeCodec(), revocations, users, machines,
            () -> AllowedDomains.parse(""), clock, UUID::randomUUID);
    private final DeviceAuthorizationService devices = new DeviceAuthorizationService(requests, machines, users, tokens,
            limiter, new SignInLimits(20, 3, 300, Duration.ofSeconds(5)), clock, new SecureRandom(), UUID::randomUUID);
    private final UUID machineId = UUID.randomUUID();
    private User ada;

    @BeforeEach
    void setUp() {
        clock.setFixed(Instant.parse("2026-12-13T10:00:00Z"));
        ada = users.add("sub-ada", "ada@example.com");
    }

    private static String code(Runnable call) {
        try {
            call.run();
        } catch (DomainException e) {
            return e.code();
        }
        return "none";
    }

    private DeviceAuthorization start() {
        return devices.start(machineId, "ada-laptop", "linux", "0.1.0", "10.0.0.7");
    }

    private MachineLogin login(String previous) {
        DeviceAuthorization started = start();
        devices.approve(started.userCode(), ada.id());
        clock.advance(Duration.ofSeconds(6));
        return devices.exchange(started.deviceCode(), previous);
    }

    @Test
    void openingTheRequestShowsTheMachineAndApprovesNothing() {
        DeviceAuthorization started = start();
        var shown = devices.details(started.userCode().toLowerCase().replace("-", ""), ada.id());
        assertThat(shown.hostname()).isEqualTo("ada-laptop");
        assertThat(shown.ipAddress()).isEqualTo("10.0.0.7");
        assertThat(shown.state()).isEqualTo(DeviceState.PENDING);
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.authorization_pending");
    }

    @Test
    void theCliIsToldEachStateOfItsRequest() {
        DeviceAuthorization started = start();
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.authorization_pending");
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.slow_down");
        clock.advance(Duration.ofSeconds(11));
        devices.deny(started.userCode(), ada.id());
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.access_denied");
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.expired");
        assertThat(code(() -> devices.exchange("no-such-code", null))).isEqualTo("device.expired");
    }

    @Test
    void approvalConnectsTheMachineAndTheTokensComeOnce() {
        DeviceAuthorization started = start();
        devices.approve(started.userCode(), ada.id());
        MachineLogin login = devices.exchange(started.deviceCode(), null);
        assertThat(login.email()).isEqualTo("ada@example.com");
        assertThat(login.tokens().access().audience()).isEqualTo(Audience.MACHINE);
        assertThat(machines.rows).hasSize(1);
        assertThat(machines.rows.values().iterator().next().familyId()).isEqualTo(login.tokens().refresh().familyId());
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.expired");
    }

    @Test
    void aSecondApprovalIsRefused() {
        DeviceAuthorization started = start();
        devices.approve(started.userCode(), ada.id());
        assertThat(code(() -> devices.approve(started.userCode(), ada.id()))).isEqualTo("device.not_pending");
        assertThat(code(() -> devices.deny(started.userCode(), ada.id()))).isEqualTo("device.not_pending");
    }

    @Test
    void loggingInAgainOnTheSameMachineReplacesTheOldTokensEvenWithoutThem() {
        MachineLogin first = login(null);
        MachineLogin second = login(null);
        assertThat(machines.rows).hasSize(1);
        assertThat(revocations.families).contains(first.tokens().refresh().familyId());
        assertThat(tokens.checkAccess(first.tokens().accessToken(), Audience.MACHINE))
                .isInstanceOf(IAccessCheck.Refused.class);
        assertThat(tokens.checkAccess(second.tokens().accessToken(), Audience.MACHINE))
                .isInstanceOf(IAccessCheck.Granted.class);
    }

    @Test
    void thePreviousRefreshTokenOfTheSameAccountIsRevokedAndAnotherAccountsIgnored() {
        MachineLogin first = login(null);
        User bob = users.add("sub-bob", "bob@example.com");
        UUID bobsFamily = UUID.randomUUID();
        var bobsMachine = machines.connect(bob.id(), UUID.randomUUID(), "b", "linux", "0.1.0", bobsFamily, clock.instant());
        TokenPair bobs = tokens.issueForMachine(bob.id(), bobsFamily, bobsMachine.machine().id());

        login(first.tokens().refreshToken());
        assertThat(revocations.tokens).containsKey(first.tokens().refresh().jti());
        login(bobs.refreshToken());
        assertThat(revocations.families).doesNotContain(bobsFamily);
        assertThat(revocations.tokens).doesNotContainKey(bobs.refresh().jti());
    }

    @Test
    void wrongCodesAreLimitedPerAccountAndThenEvenARightCodeIsRefused() {
        DeviceAuthorization started = start();
        for (int i = 0; i < 3; i++) {
            assertThat(code(() -> devices.details("BBBB-BBBB", ada.id()))).isEqualTo("device.not_found");
        }
        assertThat(code(() -> devices.details(started.userCode(), ada.id()))).isEqualTo("rate_limited");
        assertThat(code(() -> devices.approve(started.userCode(), ada.id()))).isEqualTo("rate_limited");
    }

    @Test
    void anExpiredRequestCannotBeApprovedOrExchanged() {
        DeviceAuthorization started = start();
        clock.advance(Duration.ofMinutes(10));
        assertThat(code(() -> devices.approve(started.userCode(), ada.id()))).isEqualTo("device.not_found");
        assertThat(code(() -> devices.exchange(started.deviceCode(), null))).isEqualTo("device.expired");
    }
}
