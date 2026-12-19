package com.orchestragent.application.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.exception.StorageUnavailableException;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.Membership;
import com.orchestragent.domain.workspace.valueobject.ProjectCounts;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceOverview;
import com.orchestragent.support.InMemoryFileStorage;
import com.orchestragent.support.MutableClock;
import com.orchestragent.support.Pictures;
import com.orchestragent.support.WorkspaceFakes.InMemoryInvitations;
import com.orchestragent.support.WorkspaceFakes.InMemoryMembers;
import com.orchestragent.support.WorkspaceFakes.InMemoryWorkspaces;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class WorkspaceServiceTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");

    private final InMemoryWorkspaces workspaces = new InMemoryWorkspaces();
    private final InMemoryMembers members = new InMemoryMembers();
    private final InMemoryInvitations invitations = new InMemoryInvitations();
    private final InMemoryFileStorage files = new InMemoryFileStorage();
    private final MutableClock clock = new MutableClock();
    private ProjectCounts projects = new ProjectCounts(0, 0, 0);
    private final WorkspaceService service = new WorkspaceService(workspaces, members, invitations, id -> projects,
            new WorkspaceAccess(members), files, clock, UUID::randomUUID);

    private final UserId ana = new UserId(UUID.randomUUID());
    private final UserId lena = new UserId(UUID.randomUUID());
    private final UserId stranger = new UserId(UUID.randomUUID());
    private WorkspaceId acme;

    @BeforeEach
    void setUp() {
        clock.setFixed(T0);
        acme = service.create(ana, new WorkspaceName("Acme"), new WorkspaceKey("ACME")).workspace().id();
        members.insert(new Member(acme, lena, Role.MEMBER, T0, Optional.empty()));
    }

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void theCreatorIsTheOnlyOwnerAndTheWorkspaceCountsAsOpened() {
        assertThat(members.listByWorkspace(acme)).filteredOn(m -> m.role() == Role.OWNER).extracting(Member::userId)
                .containsExactly(ana);
        assertThat(members.find(acme, ana).orElseThrow().lastOpenedAt()).contains(T0);
        failsWith("workspace.key_taken", () -> service.create(lena, new WorkspaceName("Other"), new WorkspaceKey("acme")));
    }

    @Test
    void myWorkspacesStartWithTheOneOpenedLast() {
        clock.advance(Duration.ofMinutes(1));
        WorkspaceId studio = service.create(ana, new WorkspaceName("Studio Nine"), new WorkspaceKey("SN")).workspace()
                .id();
        assertThat(service.mine(ana)).extracting(m -> m.workspace().id()).containsExactly(studio, acme);
        clock.advance(Duration.ofMinutes(1));
        service.opened(ana, acme);
        assertThat(service.mine(ana)).extracting(m -> m.workspace().id()).containsExactly(acme, studio);
        assertThat(service.mine(stranger)).isEmpty();
    }

    @Test
    void neverOpenedWorkspacesComeLastNewestMembershipFirst() {
        WorkspaceId older = service.create(stranger, new WorkspaceName("Old"), new WorkspaceKey("OLD")).workspace().id();
        clock.advance(Duration.ofMinutes(1));
        WorkspaceId newer = service.create(stranger, new WorkspaceName("New"), new WorkspaceKey("NEW")).workspace().id();
        members.insert(new Member(older, lena, Role.MEMBER, T0.plusSeconds(1), Optional.empty()));
        members.insert(new Member(newer, lena, Role.MEMBER, T0.plusSeconds(2), Optional.empty()));
        service.opened(lena, acme);
        assertThat(service.mine(lena)).extracting(m -> m.workspace().id()).containsExactly(acme, newer, older);
    }

    @Test
    void outsidersAndUnknownWorkspacesGetTheSameNotFound() {
        WorkspaceId unknown = new WorkspaceId(UUID.randomUUID());
        for (WorkspaceId id : new WorkspaceId[] {acme, unknown}) {
            failsWith("workspace.not_found", () -> service.rename(stranger, id, new WorkspaceName("Mine")));
            failsWith("workspace.not_found", () -> service.overview(stranger, id));
            failsWith("workspace.not_found", () -> service.opened(stranger, id));
            failsWith("workspace.not_found", () -> service.changeAvatar(stranger, id, Pictures.png("1")));
            failsWith("workspace.not_found", () -> service.avatar(stranger, id, UUID.randomUUID()));
        }
    }

    @Test
    void ownersAndAdminsRenameAndMembersCannot() {
        failsWith("member.forbidden", () -> service.rename(lena, acme, new WorkspaceName("Lena's")));
        assertThat(workspaces.findById(acme).orElseThrow().name().value()).isEqualTo("Acme");
        members.updateRole(acme, lena, Role.ADMIN);
        Membership renamed = service.rename(lena, acme, new WorkspaceName("Acme Labs"));
        assertThat(renamed.workspace().name().value()).isEqualTo("Acme Labs");
        assertThat(renamed.workspace().key().address()).isEqualTo("acme");
    }

    @Test
    void aNewPictureReplacesTheOldOneAndItsFileAndOnlyMembersGetIt() {
        Avatar first = service.changeAvatar(ana, acme, Pictures.png("1")).workspace().avatar().orElseThrow();
        Avatar second = service.changeAvatar(ana, acme, Pictures.webp("2")).workspace().avatar().orElseThrow();
        assertThat(files.files).containsOnlyKeys("workspace/avatars/" + acme + "/" + second.id());
        assertThat(service.avatar(lena, acme, second.id()).content()).isEqualTo(Pictures.webp("2"));
        failsWith("not_found", () -> service.avatar(lena, acme, first.id()));
        failsWith("workspace.not_found", () -> service.avatar(stranger, acme, second.id()));
        failsWith("member.forbidden", () -> service.changeAvatar(lena, acme, Pictures.png("3")));
        failsWith("member.forbidden", () -> service.removeAvatar(lena, acme));

        assertThat(service.removeAvatar(ana, acme).workspace().avatar()).isEmpty();
        assertThat(files.files).isEmpty();
    }

    @Test
    void aPictureOfTheWrongTypeIsRefusedAndTheOldOneStays() {
        Avatar first = service.changeAvatar(ana, acme, Pictures.png("1")).workspace().avatar().orElseThrow();
        failsWith("avatar.unsupported_type", () -> service.changeAvatar(ana, acme, Pictures.svg()));
        assertThat(workspaces.findById(acme).orElseThrow().avatar()).contains(first);
    }

    @Test
    void aStoreThatIsDownChangesNothing() {
        files.down = true;
        assertThatThrownBy(() -> service.changeAvatar(ana, acme, Pictures.png("1")))
                .isInstanceOf(StorageUnavailableException.class);
        assertThat(workspaces.findById(acme).orElseThrow().avatar()).isEmpty();
        files.down = false;
        workspaces.failAvatarChanges = true;
        assertThatThrownBy(() -> service.changeAvatar(ana, acme, Pictures.png("1")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(files.files).isEmpty();
    }

    @Test
    void theOverviewCountsMembersUsableInvitationsProjectsAndOpenIssues() {
        invitations.insert(Invitation.create(UUID.randomUUID(), acme, new InvitedEmail("sam@acme.dev"), Role.MEMBER, ana,
                T0));
        invitations.insert(Invitation.create(UUID.randomUUID(), acme, new InvitedEmail("old@acme.dev"), Role.MEMBER, ana,
                T0.minus(Duration.ofDays(8))));
        projects = new ProjectCounts(3, 1, 7);
        WorkspaceOverview overview = service.overview(lena, acme);
        assertThat(overview.members()).isEqualTo(2);
        assertThat(overview.pendingInvitations()).isEqualTo(1);
        assertThat(overview.owners()).containsExactly(ana);
        assertThat(overview.projects()).isEqualTo(3);
        assertThat(overview.archivedProjects()).isEqualTo(1);
        assertThat(overview.openIssues()).isEqualTo(7);
        assertThat(overview.agents() + overview.machinesOnline()).isZero();
    }
}
