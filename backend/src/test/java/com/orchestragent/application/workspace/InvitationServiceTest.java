package com.orchestragent.application.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.InvitationOutlook;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.InvitationEmail;
import com.orchestragent.domain.workspace.valueobject.InvitationSent;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.Membership;
import com.orchestragent.domain.workspace.valueobject.NewInvitation;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.support.IdentityFakes.InMemoryRateLimiter;
import com.orchestragent.support.IdentityFakes.InMemoryUsers;
import com.orchestragent.support.MutableClock;
import com.orchestragent.support.WorkspaceFakes.FakeUserService;
import com.orchestragent.support.WorkspaceFakes.InMemoryInvitations;
import com.orchestragent.support.WorkspaceFakes.InMemoryMembers;
import com.orchestragent.support.WorkspaceFakes.InMemoryWorkspaces;
import com.orchestragent.support.WorkspaceFakes.RecordingMailer;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.IntStream;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class InvitationServiceTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");

    private final InMemoryWorkspaces workspaces = new InMemoryWorkspaces();
    private final InMemoryMembers members = new InMemoryMembers();
    private final InMemoryInvitations invitations = new InMemoryInvitations();
    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryRateLimiter limiter = new InMemoryRateLimiter();
    private final RecordingMailer mailer = new RecordingMailer();
    private final List<Object> events = new ArrayList<>();
    private final MutableClock clock = new MutableClock();
    private IRateLimiter limiterInUse = limiter;
    private final InvitationService service = new InvitationService(workspaces, members, invitations,
            new WorkspaceAccess(members), new FakeUserService(users),
            new IRateLimiter() {
                @Override
                public void hit(String rule, String key, int limit, Duration window) {
                    limiterInUse.hit(rule, key, limit, window);
                }

                @Override
                public boolean isExhausted(String rule, String key, int limit) {
                    return limiterInUse.isExhausted(rule, key, limit);
                }
            }, mailer, events::add, clock, UUID::randomUUID, "http://app.example/");

    private final User ana = users.add("sub-ana", "ana@acme.dev");
    private final User adminUser = users.add("sub-adm", "adm@acme.dev");
    private final User memberUser = users.add("sub-mem", "mem@acme.dev");
    private final User lena = users.add("sub-lena", "Lena@Acme.dev");
    private final User other = users.add("sub-other", "an.personal@gmail.com");
    private WorkspaceId acme;

    @BeforeEach
    void setUp() {
        clock.setFixed(T0);
        acme = new WorkspaceId(UUID.randomUUID());
        workspaces.insert(new Workspace(acme, new WorkspaceKey("ACME"), new WorkspaceName("Acme"), Optional.empty(), T0));
        members.insert(new Member(acme, ana.id(), Role.OWNER, T0, Optional.empty()));
        members.insert(new Member(acme, adminUser.id(), Role.ADMIN, T0, Optional.empty()));
        members.insert(new Member(acme, memberUser.id(), Role.MEMBER, T0, Optional.empty()));
    }

    private static NewInvitation as(String email, Role role) {
        return new NewInvitation(new InvitedEmail(email), role);
    }

    private Invitation invite(String email) {
        return service.invite(ana.id(), acme, List.of(as(email, Role.MEMBER))).getFirst();
    }

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void anInvitationIsSavedAndAnnouncedForTheEmail() {
        Invitation sam = invite("Sam@Acme.dev");
        assertThat(sam.email().value()).isEqualTo("sam@acme.dev");
        assertThat(sam.expiresAt()).isEqualTo(T0.plus(Duration.ofDays(7)));
        assertThat(service.pending(ana.id(), acme)).containsExactly(sam);
        assertThat(events).containsExactly(new InvitationSent(sam.id(), T0));
        assertThat(mailer.sent).isEmpty();
    }

    @Test
    void ownersInviteAdminsAndAdminsOnlyMembers() {
        service.invite(ana.id(), acme, List.of(as("a@acme.dev", Role.ADMIN)));
        service.invite(adminUser.id(), acme, List.of(as("b@acme.dev", Role.MEMBER)));
        failsWith("member.forbidden", () -> service.invite(adminUser.id(), acme, List.of(as("c@acme.dev", Role.ADMIN))));
        failsWith("member.forbidden", () -> service.invite(memberUser.id(), acme, List.of(as("d@acme.dev", Role.MEMBER))));
        failsWith("member.forbidden", () -> service.invite(ana.id(), acme, List.of(as("e@acme.dev", Role.OWNER))));
        failsWith("member.forbidden", () -> service.pending(memberUser.id(), acme));
        failsWith("workspace.not_found", () -> service.invite(other.id(), acme, List.of(as("f@acme.dev", Role.MEMBER))));
        assertThat(invitations.rows).hasSize(2);
    }

    @Test
    void aMemberIsNotInvitedAgainIgnoringCase() {
        failsWith("invitation.already_member", () -> invite("MEM@acme.dev"));
        assertThat(invitations.rows).isEmpty();
    }

    @Test
    void anAddressWithAPendingInvitationIsNotInvitedAgain() {
        invite("sam@acme.dev");
        failsWith("invitation.already_pending", () -> invite("SAM@acme.dev"));
        assertThat(invitations.rows).hasSize(1);
    }

    @Test
    void severalAddressesAreInvitedAllOrNone() {
        failsWith("invitation.already_member", () -> service.invite(ana.id(), acme,
                List.of(as("one@acme.dev", Role.MEMBER), as("mem@acme.dev", Role.MEMBER))));
        failsWith("invitation.duplicate_email", () -> service.invite(ana.id(), acme,
                List.of(as("one@acme.dev", Role.MEMBER), as("One@acme.dev", Role.ADMIN))));
        failsWith("invitation.none", () -> service.invite(ana.id(), acme, List.of()));
        failsWith("invitation.too_many", () -> service.invite(ana.id(), acme,
                IntStream.range(0, 21).mapToObj(i -> as("p" + i + "@acme.dev", Role.MEMBER)).toList()));
        assertThat(invitations.rows).isEmpty();
        assertThat(service.invite(ana.id(), acme, List.of(as("one@acme.dev", Role.MEMBER),
                as("two@acme.dev", Role.ADMIN)))).hasSize(2);
    }

    @Test
    void theFiftyFirstEmailOfTheDayIsRefusedWithNothingSaved() {
        for (int i = 0; i < 49; i++) {
            invite("p" + i + "@acme.dev");
        }
        Invitation last = invite("p49@acme.dev");
        failsWith("invitation.rate_limited", () -> invite("p50@acme.dev"));
        failsWith("invitation.rate_limited", () -> service.resend(ana.id(), acme, last.id()));
        assertThat(invitations.rows).hasSize(50);
        assertThat(invitations.findById(last.id()).orElseThrow().sentAt()).isEqualTo(T0);
    }

    @Test
    void aRateLimiterThatCannotCountRefusesAndSavesNothing() {
        limiterInUse = new IRateLimiter() {
            @Override
            public void hit(String rule, String key, int limit, Duration window) {
                throw new DomainException(ErrorKind.UNAVAILABLE, "auth.unavailable", "down");
            }

            @Override
            public boolean isExhausted(String rule, String key, int limit) {
                throw new DomainException(ErrorKind.UNAVAILABLE, "auth.unavailable", "down");
            }
        };
        failsWith("auth.unavailable", () -> invite("sam@acme.dev"));
        assertThat(invitations.rows).isEmpty();
    }

    @Test
    void resendingStartsTheSevenDaysAgainAndAnnouncesIt() {
        Invitation sam = invite("sam@acme.dev");
        clock.advance(Duration.ofDays(8));
        Invitation again = service.resend(ana.id(), acme, sam.id());
        assertThat(again.expiresAt()).isEqualTo(T0.plus(Duration.ofDays(15)));
        assertThat(events).containsExactly(new InvitationSent(sam.id(), T0),
                new InvitationSent(sam.id(), T0.plus(Duration.ofDays(8))));
    }

    @Test
    void adminsResendAndRevokeOnlyMemberInvitations() {
        Invitation asAdmin = service.invite(ana.id(), acme, List.of(as("a@acme.dev", Role.ADMIN))).getFirst();
        Invitation asMember = invite("m@acme.dev");
        failsWith("member.forbidden", () -> service.resend(adminUser.id(), acme, asAdmin.id()));
        failsWith("member.forbidden", () -> service.revoke(adminUser.id(), acme, asAdmin.id()));
        failsWith("member.forbidden", () -> service.revoke(memberUser.id(), acme, asMember.id()));
        service.revoke(adminUser.id(), acme, asMember.id());
        assertThat(invitations.findById(asMember.id()).orElseThrow().state()).isEqualTo(InvitationState.REVOKED);
        failsWith("invitation.not_found", () -> service.resend(ana.id(), acme, asMember.id()));
        failsWith("invitation.not_found", () -> service.revoke(ana.id(), acme, UUID.randomUUID()));
    }

    @Test
    void anInvitationOfAnotherWorkspaceIsNotFoundHere() {
        WorkspaceId studio = new WorkspaceId(UUID.randomUUID());
        workspaces.insert(new Workspace(studio, new WorkspaceKey("SN"), new WorkspaceName("Studio"), Optional.empty(), T0));
        members.insert(new Member(studio, other.id(), Role.OWNER, T0, Optional.empty()));
        Invitation sam = invite("sam@acme.dev");
        failsWith("invitation.not_found", () -> service.revoke(other.id(), studio, sam.id()));
    }

    @Test
    void thePageStateOfEachCase() {
        Invitation forLena = invite("lena@acme.dev");
        assertThat(service.view(lena.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.VALID);
        assertThat(service.view(lena.id(), forLena.id()).memberCount()).isEqualTo(members.listByWorkspace(acme).size());
        assertThat(service.view(other.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.OTHER_ACCOUNT);
        assertThat(service.view(ana.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.JOINED);

        clock.advance(Duration.ofDays(7));
        assertThat(service.view(lena.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.EXPIRED);
        assertThat(service.view(other.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.EXPIRED);

        service.revoke(ana.id(), acme, forLena.id());
        assertThat(service.view(lena.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.REVOKED);
        failsWith("invitation.not_found", () -> service.view(lena.id(), UUID.randomUUID()));
    }

    @Test
    void theInvitedAccountJoinsWithTheInvitedRoleIgnoringCase() {
        Invitation forLena = service.invite(ana.id(), acme, List.of(as("lena@acme.dev", Role.ADMIN))).getFirst();
        Membership joined = service.accept(lena.id(), forLena.id());
        assertThat(joined.member().role()).isEqualTo(Role.ADMIN);
        assertThat(joined.member().lastOpenedAt()).contains(T0);
        assertThat(members.find(acme, lena.id())).isPresent();
        assertThat(invitations.findById(forLena.id()).orElseThrow().state()).isEqualTo(InvitationState.ACCEPTED);
        assertThat(service.view(lena.id(), forLena.id()).outlook()).isEqualTo(InvitationOutlook.JOINED);
        // Opening the used link again leads into the workspace.
        assertThat(service.accept(lena.id(), forLena.id()).workspace().id()).isEqualTo(acme);
    }

    @Test
    void anotherAccountCannotJoin() {
        Invitation forLena = invite("lena@acme.dev");
        failsWith("invitation.other_account", () -> service.accept(other.id(), forLena.id()));
        assertThat(members.find(acme, other.id())).isEmpty();
        assertThat(invitations.findById(forLena.id()).orElseThrow().isPending()).isTrue();
    }

    @Test
    void expiredRevokedAndUsedInvitationsCannotBeJoined() {
        Invitation expired = invite("lena@acme.dev");
        clock.advance(Duration.ofDays(7));
        failsWith("invitation.expired", () -> service.accept(lena.id(), expired.id()));
        service.revoke(ana.id(), acme, expired.id());
        failsWith("invitation.revoked", () -> service.accept(lena.id(), expired.id()));

        Invitation fresh = invite("lena@acme.dev");
        service.accept(lena.id(), fresh.id());
        members.delete(acme, lena.id());
        assertThat(service.view(lena.id(), fresh.id()).outlook()).isEqualTo(InvitationOutlook.USED);
        failsWith("invitation.not_pending", () -> service.accept(lena.id(), fresh.id()));
        assertThat(members.find(acme, lena.id())).isEmpty();
    }

    @Test
    void onboardingListsOnlyUsableInvitationsOfWorkspacesNotJoinedYet() {
        Invitation forLena = invite("lena@acme.dev");
        WorkspaceId studio = new WorkspaceId(UUID.randomUUID());
        workspaces.insert(new Workspace(studio, new WorkspaceKey("SN"), new WorkspaceName("Studio"), Optional.empty(), T0));
        members.insert(new Member(studio, ana.id(), Role.OWNER, T0, Optional.empty()));
        clock.advance(Duration.ofDays(6));
        Invitation fromStudio = service.invite(ana.id(), studio, List.of(as("lena@acme.dev", Role.MEMBER))).getFirst();
        assertThat(service.mine(lena.id())).extracting(v -> v.invitation().id())
                .containsExactlyInAnyOrder(forLena.id(), fromStudio.id());
        clock.advance(Duration.ofDays(1));
        assertThat(service.mine(lena.id())).extracting(v -> v.invitation().id()).containsExactly(fromStudio.id());
        service.accept(lena.id(), fromStudio.id());
        assertThat(service.mine(lena.id())).isEmpty();
        assertThat(service.mine(other.id())).isEmpty();
    }

    @Test
    void theEmailGoesOutOnlyForTheLatestSendingOfAPendingInvitation() {
        Invitation sam = invite("sam@acme.dev");
        service.deliver(sam.id(), T0);
        assertThat(mailer.sent).singleElement().satisfies(email -> {
            assertThat(email).isEqualTo(new InvitationEmail(new InvitedEmail("sam@acme.dev"), "Acme", "Someone",
                    Role.MEMBER, "http://app.example/invitations/" + sam.id(), T0.plus(Duration.ofDays(7))));
        });

        clock.advance(Duration.ofHours(1));
        service.resend(ana.id(), acme, sam.id());
        service.deliver(sam.id(), T0);
        assertThat(mailer.sent).hasSize(1);
        service.deliver(sam.id(), T0.plus(Duration.ofHours(1)));
        assertThat(mailer.sent).hasSize(2);

        service.revoke(ana.id(), acme, sam.id());
        service.deliver(sam.id(), T0.plus(Duration.ofHours(1)));
        service.deliver(UUID.randomUUID(), T0);
        assertThat(mailer.sent).hasSize(2);
    }

    @Test
    void aMailServerThatIsDownMakesTheDeliveryFailSoItIsTriedAgain() {
        Invitation sam = invite("sam@acme.dev");
        mailer.down = true;
        assertThatThrownBy(() -> service.deliver(sam.id(), T0)).isInstanceOf(IllegalStateException.class);
        mailer.down = false;
        service.deliver(sam.id(), T0);
        assertThat(mailer.sent).hasSize(1);
    }
}
