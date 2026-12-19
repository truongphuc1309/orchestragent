package com.orchestragent.infrastructure.persistence.issue.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.MoveDirection;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.gateway.IProjectCounter;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.valueobject.ProjectCounts;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.function.IntConsumer;
import java.util.stream.IntStream;

/** The issue schema against Postgres: what is stored, and what several requests at once leave behind. */
class IssueRepositoriesIT extends IntegrationTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00.123456Z");
    private static final ProjectKey WEB = new ProjectKey("WEB");

    @Autowired
    IProjectRepository projects;

    @Autowired
    IStatusRepository statuses;

    @Autowired
    IStatusService service;

    @Autowired
    IProjectCounter counter;

    @Autowired
    IWorkspaceRepository workspaces;

    @Autowired
    IMemberRepository members;

    private final UserId ana = new UserId(IdUtil.newV7());

    private WorkspaceId workspace() {
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + ThreadLocalRandom.current().nextInt(26)));
        }
        WorkspaceId id = new WorkspaceId(IdUtil.newV7());
        workspaces.insert(new Workspace(id, new WorkspaceKey(key.toString()), new WorkspaceName("Acme"),
                Optional.empty(), T0));
        members.insert(new Member(id, ana, Role.OWNER, T0, Optional.empty()));
        return id;
    }

    private static Project project(WorkspaceId ws, String key) {
        return new Project(new ProjectId(IdUtil.newV7()), ws, new ProjectKey(key), new ProjectName("Website"),
                new ProjectDescription("Text"), Optional.empty(), T0);
    }

    /** Runs the attempts at the same moment; returns the codes of the refused ones. */
    private static List<String> atOnce(int count, IntConsumer attempt) {
        CyclicBarrier start = new CyclicBarrier(count);
        List<CompletableFuture<Optional<String>>> all = IntStream.range(0, count)
                .mapToObj(i -> CompletableFuture.supplyAsync(() -> {
                    try {
                        start.await(10, TimeUnit.SECONDS);
                        attempt.accept(i);
                        return Optional.<String>empty();
                    } catch (DomainException e) {
                        return Optional.of(e.code());
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                }, r -> new Thread(r).start())).toList();
        return all.stream().map(CompletableFuture::join).flatMap(Optional::stream).toList();
    }

    private List<String> names(WorkspaceId ws) {
        return service.list(ana, ws).stream().map(s -> s.name().value()).toList();
    }

    private StatusId id(WorkspaceId ws, String name) {
        return service.list(ana, ws).stream().filter(s -> s.name().value().equals(name)).findFirst().orElseThrow().id();
    }

    private Status create(WorkspaceId ws, String name, StatusCategory category) {
        return service.create(ana, ws, new StatusName(name), StatusColor.PURPLE, category);
    }

    @Test
    void aProjectIsStoredReadBackEditedArchivedAndRestored() {
        WorkspaceId ws = workspace();
        Project web = project(ws, "WEB");
        projects.insert(web);
        assertThat(projects.find(ws, WEB)).contains(web);
        assertThat(projects.listByWorkspace(ws)).containsExactly(web);
        assertThat(projects.find(workspace(), WEB)).isEmpty();

        assertThat(projects.edit(ws, WEB, Optional.of(new ProjectName("Site")), Optional.empty())).isTrue();
        assertThat(projects.edit(ws, WEB, Optional.empty(), Optional.of(new ProjectDescription("")))).isTrue();
        Project edited = projects.find(ws, WEB).orElseThrow();
        assertThat(edited.name().value()).isEqualTo("Site");
        assertThat(edited.description().value()).isEmpty();

        projects.archive(ws, WEB, T0.plusSeconds(1));
        projects.archive(ws, WEB, T0.plusSeconds(2));
        assertThat(projects.find(ws, WEB).orElseThrow().archivedAt()).contains(T0.plusSeconds(1));
        assertThat(projects.edit(ws, WEB, Optional.of(new ProjectName("Late")), Optional.empty())).isFalse();
        assertThat(projects.find(ws, WEB).orElseThrow().name().value()).isEqualTo("Site");
        projects.restore(ws, WEB);
        assertThat(projects.find(ws, WEB).orElseThrow()).isEqualTo(edited);
        assertThat(projects.edit(ws, new ProjectKey("NOPE"), Optional.empty(), Optional.empty())).isFalse();
    }

    @Test
    void aKeyIsUniqueInItsWorkspaceAlsoForAnArchivedProjectAndAtTheSameMoment() {
        WorkspaceId ws = workspace();
        assertThat(atOnce(4, i -> projects.insert(project(ws, "WEB")))).containsExactly("project.key_taken",
                "project.key_taken", "project.key_taken");
        projects.archive(ws, WEB, T0);
        assertThatThrownBy(() -> projects.insert(project(ws, "web"))).isInstanceOf(DomainException.class);
        projects.insert(project(workspace(), "WEB"));
    }

    @Test
    void theCounterTellsActiveFromArchivedProjectsOfOneWorkspace() {
        WorkspaceId ws = workspace();
        assertThat(counter.count(ws)).isEqualTo(new ProjectCounts(0, 0, 0));
        for (String key : List.of("WEB", "API", "OPS", "LEG")) {
            projects.insert(project(ws, key));
        }
        projects.insert(project(workspace(), "WEB"));
        projects.archive(ws, new ProjectKey("LEG"), T0);
        assertThat(counter.count(ws)).isEqualTo(new ProjectCounts(3, 1, 0));
    }

    @Test
    void manyFirstLooksAtOnceLeaveOneSetOfStartingStatuses() {
        WorkspaceId ws = workspace();
        assertThat(atOnce(6, i -> assertThat(service.list(ana, ws)).hasSize(3))).isEmpty();
        assertThat(names(ws)).containsExactly("To do", "In Progress", "Done");
    }

    @Test
    void oneOfTwoDeletesAtOnceIsRefusedWhenTheCategoryWouldBeEmpty() {
        for (int round = 0; round < 5; round++) {
            WorkspaceId ws = workspace();
            List<StatusId> two = List.of(id(ws, "In Progress"), create(ws, "Code review", StatusCategory.IN_PROGRESS).id());
            assertThat(atOnce(2, i -> service.delete(ana, ws, two.get(i), Optional.empty(), ChangeSource.WEB)))
                    .containsExactly("status.last_in_category");
            assertThat(names(ws)).hasSize(3);
        }
    }

    @Test
    void oneNameAtOnceIsCreatedOnceAndTheTwentyFirstStatusNever() {
        WorkspaceId ws = workspace();
        assertThat(atOnce(4, i -> create(ws, i % 2 == 0 ? "Code review" : "CODE REVIEW", StatusCategory.IN_PROGRESS)))
                .containsExactly("status.name_taken", "status.name_taken", "status.name_taken");
        for (int i = 5; i <= 18; i++) {
            create(ws, "Status " + i, StatusCategory.TODO);
        }
        assertThat(atOnce(4, i -> create(ws, "Last " + i, StatusCategory.DONE))).containsExactly("status.limit_reached",
                "status.limit_reached");
        assertThat(names(ws)).hasSize(20);
    }

    @Test
    void statusesAreEditedMovedAndDeleted() {
        WorkspaceId ws = workspace();
        StatusId review = create(ws, "Code review", StatusCategory.IN_PROGRESS).id();
        assertThat(service.move(ana, ws, review, MoveDirection.UP)).extracting(s -> s.name().value())
                .containsExactly("To do", "Code review", "In Progress", "Done");
        service.edit(ana, ws, review, Optional.of(new StatusName("Review")), Optional.of(StatusColor.TEAL),
                Optional.of(StatusCategory.DONE));
        Status edited = service.list(ana, ws).getLast();
        assertThat(edited.id()).isEqualTo(review);
        assertThat(edited.name().value()).isEqualTo("Review");
        assertThat(edited.color()).isEqualTo(StatusColor.TEAL);
        assertThat(edited.category()).isEqualTo(StatusCategory.DONE);
        service.delete(ana, ws, review, Optional.empty(), ChangeSource.WEB);
        assertThat(names(ws)).containsExactly("To do", "In Progress", "Done");
    }

    /** The service checks names first; the index is the last guard and gives the same refusal. */
    @Test
    void theIndexRefusesATakenNameToo() {
        WorkspaceId ws = workspace();
        Status done = service.list(ana, ws).getLast();
        Status twin = new Status(new StatusId(IdUtil.newV7()), ws, new StatusName("to DO"), StatusColor.RED,
                StatusCategory.DONE, 9);
        assertThatThrownBy(() -> statuses.insert(twin)).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo("status.name_taken"));
        assertThatThrownBy(() -> statuses.update(new Status(done.id(), ws, new StatusName("TO DO"), done.color(),
                done.category(), 0))).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo("status.name_taken"));
    }
}
