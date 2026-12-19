package com.orchestragent.infrastructure.persistence.workspace.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.repository.IInvitationRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Pictures;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** The Spring Data JPA adapters of the workspace schema, against Postgres. */
class WorkspaceRepositoriesIT extends IntegrationTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00.123456Z");

    @Autowired
    IWorkspaceRepository workspaces;

    @Autowired
    IMemberRepository members;

    @Autowired
    IInvitationRepository invitations;

    /** A key no other test uses: ten random letters. */
    private static String freshKey() {
        StringBuilder key = new StringBuilder();
        ThreadLocalRandom random = ThreadLocalRandom.current();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + random.nextInt(26)));
        }
        return key.toString();
    }

    private Workspace workspace(String key) {
        Workspace w = new Workspace(new WorkspaceId(IdUtil.newV7()), new WorkspaceKey(key), new WorkspaceName("Acme"),
                Optional.empty(), T0);
        workspaces.insert(w);
        return w;
    }

    private static UserId someone() {
        return new UserId(IdUtil.newV7());
    }

    @Test
    void aWorkspaceIsStoredAndReadBack() {
        Workspace w = workspace(freshKey());
        assertThat(workspaces.findById(w.id())).contains(w);
        assertThat(workspaces.findAllById(List.of(w.id(), new WorkspaceId(UUID.randomUUID())))).containsExactly(w);
        assertThat(workspaces.findAllById(List.of())).isEmpty();

        workspaces.rename(w.id(), new WorkspaceName("Acme Labs"));
        assertThat(workspaces.findById(w.id()).orElseThrow().name().value()).isEqualTo("Acme Labs");
        assertThat(workspaces.findById(w.id()).orElseThrow().key()).isEqualTo(w.key());
    }

    @Test
    void aKeyIsTakenWhateverItsCase() {
        String key = freshKey();
        workspace(key);
        assertThatThrownBy(() -> workspace(key.toLowerCase())).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo("workspace.key_taken"));
    }

    @Test
    void twoWorkspacesCreatedAtOnceWithOneKeyLeaveOne() {
        String key = freshKey();
        List<CompletableFuture<Boolean>> attempts = IntStream.range(0, 4).mapToObj(i -> CompletableFuture.supplyAsync(() -> {
            try {
                workspace(key);
                return true;
            } catch (DomainException e) {
                return false;
            }
        })).toList();
        assertThat(attempts.stream().map(CompletableFuture::join).filter(ok -> ok).count()).isEqualTo(1);
        assertThat(jdbc.sql("select count(*) from workspace.workspaces where key = ?").param(key).query(Long.class)
                .single()).isEqualTo(1);
    }

    @Test
    void pictureChangesReturnThePictureTheyReplaced() {
        Workspace w = workspace(freshKey());
        Avatar first = Avatar.forUpload(Pictures.webp("1"));
        Avatar second = Avatar.forUpload(Pictures.webp("2"));
        assertThat(workspaces.replaceAvatar(w.id(), Optional.of(first))).isEmpty();
        assertThat(workspaces.replaceAvatar(w.id(), Optional.of(second))).contains(first);
        workspaces.rename(w.id(), new WorkspaceName("Renamed"));
        assertThat(workspaces.findById(w.id()).orElseThrow().avatar()).contains(second);
        assertThat(workspaces.replaceAvatar(w.id(), Optional.empty())).contains(second);
        assertThat(workspaces.findById(w.id()).orElseThrow().avatar()).isEmpty();
    }

    @Test
    void membersAreAddedOnceChangedAndRemoved() {
        Workspace w = workspace(freshKey());
        UserId ana = someone();
        Member owner = new Member(w.id(), ana, Role.OWNER, T0, Optional.of(T0));
        assertThat(members.insert(owner)).isTrue();
        assertThat(members.insert(new Member(w.id(), ana, Role.MEMBER, T0, Optional.empty()))).isFalse();
        assertThat(members.find(w.id(), ana)).contains(owner);
        assertThat(members.listByWorkspace(w.id())).containsExactly(owner);
        assertThat(members.listByUser(ana)).containsExactly(owner);

        members.updateRole(w.id(), ana, Role.ADMIN);
        assertThat(members.find(w.id(), ana).orElseThrow().role()).isEqualTo(Role.ADMIN);
        members.markOpened(w.id(), ana, T0.plusSeconds(60));
        assertThat(members.find(w.id(), ana).orElseThrow().lastOpenedAt()).contains(T0.plusSeconds(60));

        members.delete(w.id(), ana);
        assertThat(members.find(w.id(), ana)).isEmpty();
        assertThat(members.listByUser(ana)).isEmpty();
    }

    @Test
    void invitationsLiveFromPendingToAcceptedOrRevoked() {
        Workspace w = workspace(freshKey());
        UserId by = someone();
        Invitation sam = Invitation.create(IdUtil.newV7(), w.id(), new InvitedEmail("sam@acme.dev"), Role.MEMBER, by, T0);
        Invitation jo = Invitation.create(IdUtil.newV7(), w.id(), new InvitedEmail("jo@acme.dev"), Role.ADMIN, by,
                T0.plusSeconds(1));
        invitations.insert(sam);
        invitations.insert(jo);
        assertThat(invitations.findById(sam.id())).contains(sam);
        assertThat(invitations.pendingByWorkspace(w.id())).containsExactly(jo, sam);
        assertThat(invitations.pendingByEmail(new InvitedEmail("SAM@acme.dev"))).containsExactly(sam);

        Instant later = T0.plus(Duration.ofDays(3));
        invitations.resend(sam.id(), later, later.plus(Duration.ofDays(7)));
        assertThat(invitations.findById(sam.id()).orElseThrow().sentAt()).isEqualTo(later);

        UserId samUser = someone();
        invitations.accept(sam.id(), samUser, later);
        invitations.revoke(jo.id());
        assertThat(invitations.findById(sam.id()).orElseThrow().state()).isEqualTo(InvitationState.ACCEPTED);
        assertThat(invitations.findById(sam.id()).orElseThrow().acceptedBy()).contains(samUser);
        assertThat(invitations.findById(jo.id()).orElseThrow().state()).isEqualTo(InvitationState.REVOKED);
        assertThat(invitations.pendingByWorkspace(w.id())).isEmpty();

        // Revoking or accepting is done once: a used invitation stays as it was.
        invitations.revoke(sam.id());
        assertThat(invitations.findById(sam.id()).orElseThrow().state()).isEqualTo(InvitationState.ACCEPTED);
        // The address is free again for a new invitation.
        invitations.insert(Invitation.create(IdUtil.newV7(), w.id(), sam.email(), Role.MEMBER, by, later));
    }

    @Test
    void anAddressHasOnePendingInvitationPerWorkspaceAlsoWhenTwoAreSentAtOnce() {
        Workspace w = workspace(freshKey());
        Workspace other = workspace(freshKey());
        InvitedEmail email = new InvitedEmail("dup-" + UUID.randomUUID() + "@acme.dev");
        List<CompletableFuture<Boolean>> attempts = IntStream.range(0, 4).mapToObj(i -> CompletableFuture.supplyAsync(() -> {
            try {
                invitations.insert(Invitation.create(IdUtil.newV7(), w.id(), email, Role.MEMBER, someone(), T0));
                return true;
            } catch (DomainException e) {
                assertThat(e.code()).isEqualTo("invitation.already_pending");
                return false;
            }
        })).toList();
        assertThat(attempts.stream().map(CompletableFuture::join).filter(ok -> ok).count()).isEqualTo(1);
        // Another workspace may invite the same address.
        invitations.insert(Invitation.create(IdUtil.newV7(), other.id(), email, Role.MEMBER, someone(), T0));
        assertThat(invitations.pendingByEmail(email)).hasSize(2);
    }
}
