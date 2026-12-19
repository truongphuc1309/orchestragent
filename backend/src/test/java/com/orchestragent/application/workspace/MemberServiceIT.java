package com.orchestragent.application.workspace;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceService;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.support.IntegrationTest;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;

/** The workspace row lock of design D4, against Postgres: two changes at once cannot remove the last owner. */
class MemberServiceIT extends IntegrationTest {

    @Autowired
    IWorkspaceService workspaces;

    @Autowired
    IMemberService service;

    @Autowired
    IMemberRepository members;

    private static String key() {
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + ThreadLocalRandom.current().nextInt(26)));
        }
        return key.toString();
    }

    private static String attempt(Runnable change, CountDownLatch start) {
        try {
            start.await();
            change.run();
            return "ok";
        } catch (DomainException e) {
            return e.code();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return "interrupted";
        }
    }

    @RepeatedTest(5)
    void twoOwnersLoweringEachOtherAtOnceLeaveOneOwner() {
        UserId ana = new UserId(IdUtil.newV7());
        UserId bob = new UserId(IdUtil.newV7());
        WorkspaceId acme = workspaces.create(ana, new WorkspaceName("Acme"), new WorkspaceKey(key())).workspace().id();
        members.insert(new Member(acme, bob, Role.OWNER, Instant.now(), Optional.empty()));

        CountDownLatch start = new CountDownLatch(1);
        CompletableFuture<String> first = CompletableFuture.supplyAsync(
                () -> attempt(() -> service.changeRole(ana, acme, bob, Role.MEMBER), start));
        CompletableFuture<String> second = CompletableFuture.supplyAsync(
                () -> attempt(() -> service.changeRole(bob, acme, ana, Role.MEMBER), start));
        start.countDown();

        // The second change waits for the first, then finds its author no longer an owner.
        assertThat(List.of(first.join(), second.join())).containsExactlyInAnyOrder("ok", "member.forbidden");
        assertThat(members.listByWorkspace(acme)).filteredOn(m -> m.role() == Role.OWNER).hasSize(1);
    }

    @RepeatedTest(5)
    void twoOwnersLoweringTheirOwnRoleAtOnceLeaveOneOwner() {
        UserId ana = new UserId(IdUtil.newV7());
        UserId bob = new UserId(IdUtil.newV7());
        WorkspaceId acme = workspaces.create(ana, new WorkspaceName("Acme"), new WorkspaceKey(key())).workspace().id();
        members.insert(new Member(acme, bob, Role.OWNER, Instant.now(), Optional.empty()));

        CountDownLatch start = new CountDownLatch(1);
        CompletableFuture<String> first = CompletableFuture.supplyAsync(
                () -> attempt(() -> service.changeRole(ana, acme, ana, Role.ADMIN), start));
        CompletableFuture<String> second = CompletableFuture.supplyAsync(
                () -> attempt(() -> service.changeRole(bob, acme, bob, Role.ADMIN), start));
        start.countDown();

        assertThat(List.of(first.join(), second.join())).containsExactlyInAnyOrder("ok", "member.last_owner");
        assertThat(members.listByWorkspace(acme)).filteredOn(m -> m.role() == Role.OWNER).hasSize(1);
    }

    @RepeatedTest(5)
    void twoOwnersLeavingAtOnceLeaveOneOwner() {
        UserId ana = new UserId(IdUtil.newV7());
        UserId bob = new UserId(IdUtil.newV7());
        WorkspaceId acme = workspaces.create(ana, new WorkspaceName("Acme"), new WorkspaceKey(key())).workspace().id();
        members.insert(new Member(acme, bob, Role.OWNER, Instant.now(), Optional.empty()));

        CountDownLatch start = new CountDownLatch(1);
        CompletableFuture<String> first = CompletableFuture.supplyAsync(() -> attempt(() -> service.leave(ana, acme), start));
        CompletableFuture<String> second = CompletableFuture.supplyAsync(() -> attempt(() -> service.leave(bob, acme), start));
        start.countDown();

        assertThat(List.of(first.join(), second.join())).containsExactlyInAnyOrder("ok", "member.last_owner");
        assertThat(members.listByWorkspace(acme)).singleElement().extracting(Member::role).isEqualTo(Role.OWNER);
    }
}
