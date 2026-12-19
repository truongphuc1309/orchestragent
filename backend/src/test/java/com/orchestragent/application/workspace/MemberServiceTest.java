package com.orchestragent.application.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.support.WorkspaceFakes.InMemoryMembers;
import com.orchestragent.support.WorkspaceFakes.InMemoryWorkspaces;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class MemberServiceTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");

    private final InMemoryWorkspaces workspaces = new InMemoryWorkspaces();
    private final InMemoryMembers members = new InMemoryMembers();
    private final MemberService service = new MemberService(workspaces, members, new WorkspaceAccess(members));
    private final WorkspaceId acme = new WorkspaceId(UUID.randomUUID());

    private final UserId owner = new UserId(UUID.randomUUID());
    private final UserId admin = new UserId(UUID.randomUUID());
    private final UserId otherAdmin = new UserId(UUID.randomUUID());
    private final UserId member = new UserId(UUID.randomUUID());
    private final UserId otherMember = new UserId(UUID.randomUUID());
    private final UserId stranger = new UserId(UUID.randomUUID());

    @BeforeEach
    void setUp() {
        workspaces.insert(new Workspace(acme, new WorkspaceKey("ACME"), new WorkspaceName("Acme"), Optional.empty(), T0));
        add(owner, Role.OWNER, 0);
        add(admin, Role.ADMIN, 1);
        add(otherAdmin, Role.ADMIN, 2);
        add(member, Role.MEMBER, 3);
        add(otherMember, Role.MEMBER, 4);
    }

    private void add(UserId who, Role role, int second) {
        members.insert(new Member(acme, who, role, T0.plusSeconds(second), Optional.empty()));
    }

    private Role roleOf(UserId who) {
        return members.find(acme, who).orElseThrow().role();
    }

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void theListShowsOwnersThenAdminsThenMembersEachByJoinDate() {
        assertThat(service.list(member, acme)).extracting(Member::userId)
                .containsExactly(owner, admin, otherAdmin, member, otherMember);
        failsWith("workspace.not_found", () -> service.list(stranger, acme));
    }

    @Test
    void anOwnerChangesAnyRole() {
        assertThat(service.changeRole(owner, acme, member, Role.ADMIN).role()).isEqualTo(Role.ADMIN);
        service.changeRole(owner, acme, admin, Role.OWNER);
        assertThat(roleOf(admin)).isEqualTo(Role.OWNER);
        service.changeRole(owner, acme, admin, Role.MEMBER);
        assertThat(roleOf(admin)).isEqualTo(Role.MEMBER);
    }

    @Test
    void everyRefusalOfTheTruthTableChangesNothing() {
        failsWith("member.forbidden", () -> service.changeRole(admin, acme, otherAdmin, Role.MEMBER));
        failsWith("member.forbidden", () -> service.changeRole(admin, acme, owner, Role.MEMBER));
        failsWith("member.forbidden", () -> service.changeRole(admin, acme, member, Role.ADMIN));
        failsWith("member.forbidden", () -> service.changeRole(admin, acme, member, Role.OWNER));
        failsWith("member.forbidden", () -> service.changeRole(admin, acme, admin, Role.MEMBER));
        failsWith("member.forbidden", () -> service.changeRole(member, acme, otherMember, Role.MEMBER));
        failsWith("member.forbidden", () -> service.changeRole(member, acme, member, Role.ADMIN));
        failsWith("member.forbidden", () -> service.remove(admin, acme, otherAdmin));
        failsWith("member.forbidden", () -> service.remove(admin, acme, owner));
        failsWith("member.forbidden", () -> service.remove(member, acme, otherMember));
        assertThat(service.list(owner, acme)).hasSize(5);
        assertThat(roleOf(otherAdmin)).isEqualTo(Role.ADMIN);
        assertThat(roleOf(member)).isEqualTo(Role.MEMBER);
    }

    @Test
    void anAdminRemovesAMember() {
        service.remove(admin, acme, member);
        assertThat(members.find(acme, member)).isEmpty();
    }

    @Test
    void anOutsiderAndAnUnknownWorkspaceAreNotFoundAndAnUnknownTargetIsNotAMember() {
        failsWith("workspace.not_found", () -> service.changeRole(stranger, acme, member, Role.ADMIN));
        failsWith("workspace.not_found", () -> service.remove(stranger, acme, member));
        failsWith("workspace.not_found", () -> service.leave(stranger, acme));
        failsWith("workspace.not_found", () -> service.leave(owner, new WorkspaceId(UUID.randomUUID())));
        failsWith("member.not_found", () -> service.changeRole(owner, acme, stranger, Role.ADMIN));
        failsWith("member.not_found", () -> service.remove(owner, acme, stranger));
    }

    @Test
    void removingOneselfIsLeaving() {
        failsWith("member.use_leave", () -> service.remove(admin, acme, admin));
    }

    @Test
    void theLastOwnerCannotLeaveNorLowerTheirRoleNorBeRemoved() {
        failsWith("member.last_owner", () -> service.leave(owner, acme));
        failsWith("member.last_owner", () -> service.changeRole(owner, acme, owner, Role.ADMIN));
        assertThat(roleOf(owner)).isEqualTo(Role.OWNER);

        service.changeRole(owner, acme, admin, Role.OWNER);
        service.changeRole(owner, acme, owner, Role.MEMBER);
        assertThat(roleOf(owner)).isEqualTo(Role.MEMBER);
        failsWith("member.last_owner", () -> service.leave(admin, acme));
    }

    @Test
    void anOwnerLeavesWhenAnotherOwnerStays() {
        service.changeRole(owner, acme, admin, Role.OWNER);
        service.leave(owner, acme);
        assertThat(members.find(acme, owner)).isEmpty();
        service.leave(member, acme);
        assertThat(members.find(acme, member)).isEmpty();
    }
}
