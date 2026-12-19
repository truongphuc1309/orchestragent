package com.orchestragent.application.issue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.application.workspace.WorkspaceAccess;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.support.IssueFakes.InMemoryIssues;
import com.orchestragent.support.IssueFakes.InMemoryProjects;
import com.orchestragent.support.MutableClock;
import com.orchestragent.support.WorkspaceFakes.InMemoryMembers;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ProjectServiceTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");
    private static final ProjectKey WEB = new ProjectKey("WEB");

    private final InMemoryMembers members = new InMemoryMembers();
    private final InMemoryProjects projects = new InMemoryProjects();
    private final MutableClock clock = new MutableClock();
    private final ProjectService service = new ProjectService(projects, new InMemoryIssues(),
            new WorkspaceAccess(members), clock, UUID::randomUUID);

    private final UserId ana = new UserId(UUID.randomUUID());
    private final UserId adam = new UserId(UUID.randomUUID());
    private final UserId lena = new UserId(UUID.randomUUID());
    private final UserId stranger = new UserId(UUID.randomUUID());
    private final WorkspaceId acme = new WorkspaceId(UUID.randomUUID());
    private final WorkspaceId studio = new WorkspaceId(UUID.randomUUID());

    @BeforeEach
    void setUp() {
        members.insert(new Member(acme, ana, Role.OWNER, T0, Optional.empty()));
        members.insert(new Member(acme, adam, Role.ADMIN, T0, Optional.empty()));
        members.insert(new Member(acme, lena, Role.MEMBER, T0, Optional.empty()));
        members.insert(new Member(studio, ana, Role.OWNER, T0, Optional.empty()));
    }

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    private Project create(UserId caller, WorkspaceId ws, String name, String key) {
        return service.create(caller, ws, new ProjectName(name), new ProjectKey(key), new ProjectDescription("Text"));
    }

    @Test
    void ownersAndAdminsCreateProjectsAndEveryMemberSeesThem() {
        assertThat(service.list(lena, acme)).isEmpty();
        create(ana, acme, "Website", "WEB");
        create(adam, acme, "api", "API");
        assertThat(service.list(lena, acme)).extracting(p -> p.key().value()).containsExactly("API", "WEB");
        assertThat(service.list(ana, studio)).isEmpty();
    }

    @Test
    void aPlainMemberChangesNothing() {
        Project web = create(ana, acme, "Website", "WEB");
        failsWith("project.forbidden", () -> create(lena, acme, "Mine", "MINE"));
        failsWith("project.forbidden", () -> service.edit(lena, acme, WEB, Optional.empty(), Optional.empty()));
        failsWith("project.forbidden", () -> service.archive(lena, acme, WEB));
        failsWith("project.forbidden", () -> service.restore(lena, acme, WEB));
        assertThat(projects.rows).containsExactly(web);
    }

    @Test
    void outsidersGetNotFound() {
        create(ana, acme, "Website", "WEB");
        failsWith("workspace.not_found", () -> service.list(stranger, acme));
        failsWith("workspace.not_found", () -> create(stranger, acme, "Mine", "MINE"));
        failsWith("workspace.not_found", () -> service.edit(stranger, acme, WEB, Optional.empty(), Optional.empty()));
        failsWith("workspace.not_found", () -> service.archive(stranger, acme, WEB));
        failsWith("workspace.not_found", () -> service.restore(stranger, acme, WEB));
        failsWith("workspace.not_found", () -> service.list(stranger, new WorkspaceId(UUID.randomUUID())));
    }

    @Test
    void aKeyStaysTakenWhileArchivedButOnlyInItsWorkspace() {
        create(ana, acme, "Website", "WEB");
        service.archive(ana, acme, WEB);
        failsWith("project.key_taken", () -> create(ana, acme, "Other", "web"));
        assertThat(create(ana, studio, "Website", "WEB").workspaceId()).isEqualTo(studio);
    }

    @Test
    void editingChangesOnlyWhatIsGiven() {
        create(ana, acme, "Website", "WEB");
        Project renamed = service.edit(adam, acme, WEB, Optional.of(new ProjectName("Site")), Optional.empty());
        assertThat(renamed.name().value()).isEqualTo("Site");
        assertThat(renamed.description().value()).isEqualTo("Text");
        Project cleared = service.edit(adam, acme, WEB, Optional.empty(), Optional.of(new ProjectDescription("")));
        assertThat(cleared.name().value()).isEqualTo("Site");
        assertThat(cleared.description().value()).isEmpty();
        failsWith("project.not_found", () -> service.edit(ana, acme, new ProjectKey("NOPE"), Optional.empty(),
                Optional.empty()));
    }

    @Test
    void anArchivedProjectIsListedLastRefusesEditsAndCanBeRestored() {
        clock.setFixed(T0);
        create(ana, acme, "Alpha", "ALPHA");
        create(ana, acme, "Website", "WEB");
        ProjectKey alpha = new ProjectKey("ALPHA");
        assertThat(service.archive(ana, acme, alpha).archivedAt()).contains(T0);
        clock.advance(Duration.ofHours(1));
        assertThat(service.archive(ana, acme, alpha).archivedAt()).contains(T0);
        assertThat(service.list(ana, acme)).extracting(p -> p.key().value()).containsExactly("WEB", "ALPHA");
        failsWith("project.archived", () -> service.edit(ana, acme, alpha, Optional.of(new ProjectName("B")),
                Optional.empty()));

        assertThat(service.restore(ana, acme, alpha).isArchived()).isFalse();
        assertThat(service.restore(ana, acme, alpha).name().value()).isEqualTo("Alpha");
        failsWith("project.not_found", () -> service.archive(ana, acme, new ProjectKey("NOPE")));
        failsWith("project.not_found", () -> service.restore(ana, acme, new ProjectKey("NOPE")));
    }
}
