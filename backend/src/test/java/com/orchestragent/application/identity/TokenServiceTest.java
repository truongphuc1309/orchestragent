package com.orchestragent.application.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.exception.RevocationUnavailableException;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.identity.valueobject.IAccessCheck;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.support.IdentityFakes.FakeCodec;
import com.orchestragent.support.IdentityFakes.InMemoryMachines;
import com.orchestragent.support.IdentityFakes.InMemoryRevocations;
import com.orchestragent.support.IdentityFakes.InMemoryUsers;
import com.orchestragent.support.MutableClock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class TokenServiceTest {

    private final FakeCodec codec = new FakeCodec();
    private final InMemoryRevocations revocations = new InMemoryRevocations();
    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryMachines machines = new InMemoryMachines();
    private final MutableClock clock = new MutableClock();
    private final AtomicReference<AllowedDomains> domains = new AtomicReference<>(AllowedDomains.parse(""));
    private final TokenService tokens = new TokenService(codec, revocations, users, machines, domains::get, clock,
            UUID::randomUUID);
    private User ada;

    @BeforeEach
    void setUp() {
        clock.setFixed(Instant.parse("2026-12-13T10:00:00Z"));
        ada = users.add("google-ada", "ada@example.com");
    }

    private static String code(Runnable call) {
        try {
            call.run();
        } catch (DomainException e) {
            return e.code();
        }
        return "none";
    }

    @Test
    void aFreshAccessTokenIsGranted() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        assertThat(tokens.checkAccess(pair.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Granted.class);
        assertThat(pair.access().familyId()).isEqualTo(pair.refresh().familyId());
    }

    @Test
    void anExpiredAccessTokenAsksForARefresh() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        clock.advance(Duration.ofMinutes(16));
        assertThat(tokens.checkAccess(pair.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Expired.class);
    }

    @Test
    void aRefreshTokenIsNotAnAccessTokenAndAWebTokenIsNotAMachineToken() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        assertThat(tokens.checkAccess(pair.refreshToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Refused.class);
        assertThat(tokens.checkAccess(pair.accessToken(), Audience.MACHINE)).isInstanceOf(IAccessCheck.Refused.class);
        assertThat(code(() -> tokens.refresh(pair.accessToken(), Audience.WEB))).isEqualTo("auth.unauthenticated");
        assertThat(code(() -> tokens.refresh(pair.refreshToken(), Audience.MACHINE))).isEqualTo("auth.unauthenticated");
        assertThat(tokens.checkAccess("garbage", Audience.WEB)).isInstanceOf(IAccessCheck.Refused.class);
    }

    @Test
    void aRefreshIssuesANewPairOfTheSameFamilyAndTheOldTokenIsUsedUp() {
        TokenPair first = tokens.issueForBrowser(ada.id());
        clock.advance(Duration.ofMinutes(20));
        TokenPair second = tokens.refresh(first.refreshToken(), Audience.WEB);
        assertThat(second.refresh().familyId()).isEqualTo(first.refresh().familyId());
        assertThat(second.refresh().expiresAt()).isEqualTo(clock.instant().plus(Duration.ofDays(7)));
        assertThat(tokens.checkAccess(second.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Granted.class);
        assertThat(revocations.ttls.get(first.refresh().jti()))
                .isEqualTo(Duration.ofDays(7).minusMinutes(20).plusSeconds(30));
    }

    @Test
    void aSecondRefreshWithinTenSecondsIsSupersededAndDoesNotEndTheSession() {
        TokenPair first = tokens.issueForBrowser(ada.id());
        TokenPair winner = tokens.refresh(first.refreshToken(), Audience.WEB);
        clock.advance(Duration.ofSeconds(10));
        assertThat(code(() -> tokens.refresh(first.refreshToken(), Audience.WEB))).isEqualTo("auth.refresh_superseded");
        assertThat(revocations.families).isEmpty();
        assertThat(tokens.checkAccess(winner.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Granted.class);
    }

    @Test
    void aReplayedRefreshTokenCutsOffEverySessionOfThatSignIn() {
        TokenPair first = tokens.issueForBrowser(ada.id());
        TokenPair winner = tokens.refresh(first.refreshToken(), Audience.WEB);
        clock.advance(Duration.ofSeconds(11));
        assertThat(code(() -> tokens.refresh(first.refreshToken(), Audience.WEB))).isEqualTo("auth.unauthenticated");
        assertThat(revocations.families).containsExactly(first.refresh().familyId());
        assertThat(tokens.checkAccess(winner.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Refused.class);
        assertThat(code(() -> tokens.refresh(winner.refreshToken(), Audience.WEB))).isEqualTo("auth.unauthenticated");
    }

    @Test
    void anExpiredRefreshTokenIsRefused() {
        TokenPair first = tokens.issueForBrowser(ada.id());
        clock.advance(Duration.ofDays(7).plusMinutes(1));
        assertThat(code(() -> tokens.refresh(first.refreshToken(), Audience.WEB))).isEqualTo("auth.unauthenticated");
    }

    @Test
    void aSignInThatLivesWhileUsedHasNoMaximum() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        for (int day = 0; day < 30; day++) {
            clock.advance(Duration.ofDays(6));
            pair = tokens.refresh(pair.refreshToken(), Audience.WEB);
        }
        assertThat(tokens.checkAccess(pair.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Granted.class);
    }

    @Test
    void anAccountWhoseDomainIsNoLongerAllowedCannotRefresh() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        domains.set(AllowedDomains.parse("company.com"));
        assertThat(code(() -> tokens.refresh(pair.refreshToken(), Audience.WEB))).isEqualTo("auth.unauthenticated");
        assertThat(revocations.families).contains(pair.refresh().familyId());
    }

    @Test
    void aMachineRefreshNeedsItsMachinesRowEvenWhenTheRevocationsWereLost() {
        UUID family = UUID.randomUUID();
        var connected = machines.connect(ada.id(), UUID.randomUUID(), "h", "linux", "0.1.0", family, clock.instant());
        TokenPair pair = tokens.issueForMachine(ada.id(), family, connected.machine().id());
        clock.advance(Duration.ofMinutes(5));
        TokenPair renewed = tokens.refresh(pair.refreshToken(), Audience.MACHINE);
        assertThat(machines.rows.get(connected.machine().id()).lastSeenAt()).isEqualTo(clock.instant());

        machines.delete(connected.machine().id());
        assertThat(code(() -> tokens.refresh(renewed.refreshToken(), Audience.MACHINE)))
                .isEqualTo("auth.unauthenticated");
    }

    @Test
    void signOutBlacklistsBothTokensForTheTimeTheyHaveLeft() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        tokens.signOut(pair.accessToken(), pair.refreshToken());
        assertThat(revocations.tokens.get(pair.access().jti()).reason()).isEqualTo(RevocationReason.LOGOUT);
        assertThat(revocations.ttls.get(pair.access().jti())).isEqualTo(Duration.ofMinutes(15).plusSeconds(30));
        assertThat(revocations.ttls.get(pair.refresh().jti())).isEqualTo(Duration.ofDays(7).plusSeconds(30));
        assertThat(tokens.checkAccess(pair.accessToken(), Audience.WEB)).isInstanceOf(IAccessCheck.Refused.class);
        assertThat(code(() -> tokens.refresh(pair.refreshToken(), Audience.WEB))).isEqualTo("auth.unauthenticated");
    }

    @Test
    void whenRevocationsCannotBeCheckedNothingPasses() {
        TokenPair pair = tokens.issueForBrowser(ada.id());
        revocations.down = true;
        assertThatThrownBy(() -> tokens.checkAccess(pair.accessToken(), Audience.WEB))
                .isInstanceOf(RevocationUnavailableException.class);
        assertThatThrownBy(() -> tokens.refresh(pair.refreshToken(), Audience.WEB))
                .isInstanceOf(RevocationUnavailableException.class);
    }
}
