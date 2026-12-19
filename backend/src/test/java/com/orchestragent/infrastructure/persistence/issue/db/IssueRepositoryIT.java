package com.orchestragent.infrastructure.persistence.issue.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.interfaces.service.IIssueService;
import com.orchestragent.domain.issue.interfaces.service.IProjectService;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueDetails;
import com.orchestragent.domain.issue.valueobject.IssueEdit;
import com.orchestragent.domain.issue.valueobject.IssueFilter;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueTitle;
import com.orchestragent.domain.issue.valueobject.NewIssue;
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
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.support.IntegrationTest;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.function.IntConsumer;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

/** Issues against Postgres through their use cases: what is stored, and what several requests at once leave behind. */
class IssueRepositoryIT extends IntegrationTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");
    private static final ProjectKey WEB = new ProjectKey("WEB");
    private static final ProjectKey LEG = new ProjectKey("LEG");

    @Autowired
    IIssueService service;

    @Autowired
    IStatusService statusService;

    @Autowired
    IProjectService projectService;

    @Autowired
    IProjectRepository projects;

    @Autowired
    IStatusRepository statuses;

    @Autowired
    IWorkspaceRepository workspaces;

    @Autowired
    IMemberRepository members;

    @Autowired
    IProjectCounter counter;

    @Autowired
    TransactionTemplate transaction;

    private final UserId ana = new UserId(IdUtil.newV7());
    private final UserId minh = new UserId(IdUtil.newV7());
    private WorkspaceId ws;

    @BeforeEach
    void aWorkspaceWithTwoProjects() {
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + ThreadLocalRandom.current().nextInt(26)));
        }
        ws = new WorkspaceId(IdUtil.newV7());
        workspaces.insert(new Workspace(ws, new WorkspaceKey(key.toString()), new WorkspaceName("Acme"),
                Optional.empty(), T0));
        members.insert(new Member(ws, ana, Role.OWNER, T0, Optional.empty()));
        members.insert(new Member(ws, minh, Role.MEMBER, T0, Optional.empty()));
        for (ProjectKey project : List.of(WEB, LEG)) {
            projects.insert(new Project(new ProjectId(IdUtil.newV7()), ws, project, new ProjectName("Website"),
                    new ProjectDescription(""), Optional.empty(), T0));
        }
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

    private IssueKey create(UserId caller, ProjectKey project, Optional<StatusId> status, Priority priority,
                            Optional<UserId> assignee) {
        return service.create(caller, ws, new NewIssue(project, new IssueTitle("Work"), new IssueDescription("Text"),
                status, priority, assignee)).issue().key();
    }

    private IssueKey create() {
        return create(ana, WEB, Optional.empty(), Priority.NONE, Optional.empty());
    }

    private StatusId status(String name) {
        return statusService.list(ana, ws).stream().filter(s -> s.name().value().equals(name)).findFirst().orElseThrow()
                .id();
    }

    private static IssueEdit title(String title) {
        return new IssueEdit(Optional.of(new IssueTitle(title)), Optional.empty(), Optional.empty(), Optional.empty(),
                false, Optional.empty());
    }

    private static IssueEdit to(StatusId status) {
        return new IssueEdit(Optional.empty(), Optional.empty(), Optional.of(status), Optional.empty(), false,
                Optional.empty());
    }

    private List<String> keys(UserId caller, IssueFilter filter) {
        return service.list(caller, ws, filter).issues().stream().map(v -> v.issue().key().value()).toList();
    }

    private static IssueFilter filter(boolean mine, Set<ProjectKey> projects, Set<StatusId> statuses,
                                      Set<UserId> assignees, boolean unassigned, Set<Priority> priorities) {
        return new IssueFilter(mine, projects, statuses, assignees, unassigned, priorities);
    }

    @Test
    void anIssueIsStoredReadBackChangedAndDeleted() {
        IssueKey key = create(minh, WEB, Optional.empty(), Priority.HIGH, Optional.of(ana));
        IssueDetails page = service.get(ana, ws, key);
        assertThat(page.view().issue().title().value()).isEqualTo("Work");
        assertThat(page.view().issue().priority()).isEqualTo(Priority.HIGH);
        assertThat(page.view().issue().assignee()).contains(ana);
        assertThat(page.view().issue().creator()).isEqualTo(minh);
        assertThat(page.view().project().key()).isEqualTo(WEB);
        assertThat(page.view().status().name().value()).isEqualTo("To do");
        assertThat(page.description().value()).isEqualTo("Text");

        clock.advance(Duration.ofMinutes(5));
        service.edit(ana, ws, key, title("Better"), ChangeSource.WEB);
        service.edit(ana, ws, key, new IssueEdit(Optional.empty(), Optional.of(new IssueDescription("")),
                Optional.of(status("Done")), Optional.of(Priority.LOW), true, Optional.empty()), ChangeSource.WEB);
        IssueDetails changed = service.get(ana, ws, key);
        assertThat(changed.view().issue().title().value()).isEqualTo("Better");
        assertThat(changed.description().value()).isEmpty();
        assertThat(changed.view().issue().assignee()).isEmpty();
        assertThat(changed.view().issue().priority()).isEqualTo(Priority.LOW);
        assertThat(changed.view().issue().createdAt()).isEqualTo(page.view().issue().createdAt());
        assertThat(changed.view().issue().updatedAt()).isAfter(page.view().issue().updatedAt());
        assertThat(changed.events()).hasSize(2);

        service.delete(minh, ws, key);
        assertThatThrownBy(() -> service.get(ana, ws, key)).isInstanceOf(DomainException.class);
        assertThat(jdbc.sql("select count(*) from issue.issue_events where issue_id = ?")
                .param(page.view().issue().id().value()).query(Integer.class).single()).isZero();
        assertThat(create().value()).isEqualTo("WEB-2");
    }

    @Test
    void issuesCreatedAtOnceGetDifferentNumbersAndOneSetOfStatuses() {
        assertThat(atOnce(8, i -> create())).isEmpty();
        assertThat(keys(ana, filter(false, Set.of(), Set.of(), Set.of(), false, Set.of())))
                .containsExactlyInAnyOrder("WEB-1", "WEB-2", "WEB-3", "WEB-4", "WEB-5", "WEB-6", "WEB-7", "WEB-8");
        assertThat(statusService.list(ana, ws)).hasSize(3);
    }

    @Test
    void changesOfDifferentValuesAtOnceAreBothKept() {
        StatusId done = status("Done");
        for (int round = 0; round < 10; round++) {
            IssueKey key = create();
            assertThat(atOnce(2, i -> service.edit(ana, ws, key, i == 0 ? title("Better") : to(done), ChangeSource.WEB)))
                    .isEmpty();
            IssueDetails page = service.get(ana, ws, key);
            assertThat(page.view().issue().title().value()).isEqualTo("Better");
            assertThat(page.view().status().id()).isEqualTo(done);
        }
    }

    /** Whoever comes second sees what the first one left, so the activity never tells the same move twice. */
    @Test
    void theSameMoveAtOnceIsOneLineOfActivity() {
        StatusId done = status("Done");
        for (int round = 0; round < 10; round++) {
            IssueKey key = create();
            assertThat(atOnce(3, i -> service.edit(ana, ws, key, to(done), ChangeSource.WEB))).isEmpty();
            assertThat(service.get(ana, ws, key).events()).hasSize(1);
        }
    }

    @Test
    void aProjectIsNotArchivedInTheMiddleOfAChange() throws Exception {
        IssueKey key = create();
        CountDownLatch changed = new CountDownLatch(1);
        CompletableFuture<Void> archive = CompletableFuture.runAsync(() -> {
            try {
                changed.await(10, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
            projectService.archive(ana, ws, WEB);
        }, r -> new Thread(r).start());
        transaction.executeWithoutResult(tx -> {
            service.edit(ana, ws, key, title("Better"), ChangeSource.WEB);
            changed.countDown();
            assertThatThrownBy(() -> archive.get(700, TimeUnit.MILLISECONDS))
                    .isInstanceOf(java.util.concurrent.TimeoutException.class);
        });
        archive.get(10, TimeUnit.SECONDS);
        assertThatThrownBy(() -> service.edit(ana, ws, key, title("Late"), ChangeSource.WEB))
                .isInstanceOfSatisfying(DomainException.class, e -> assertThat(e.code()).isEqualTo("project.archived"));
        assertThat(service.get(ana, ws, key).view().issue().title().value()).isEqualTo("Better");
    }

    @Test
    void listsAreFilteredAndTheNewestUpdateComesFirst() {
        StatusId done = status("Done");
        create(ana, WEB, Optional.empty(), Priority.URGENT, Optional.of(minh));
        clock.advance(Duration.ofMinutes(1));
        create(ana, WEB, Optional.of(done), Priority.HIGH, Optional.empty());
        clock.advance(Duration.ofMinutes(1));
        create(minh, LEG, Optional.empty(), Priority.NONE, Optional.of(ana));
        clock.advance(Duration.ofMinutes(1));
        create(minh, WEB, Optional.empty(), Priority.HIGH, Optional.of(minh));
        Set<ProjectKey> any = Set.of();
        assertThat(keys(ana, filter(false, any, Set.of(), Set.of(), false, Set.of())))
                .containsExactly("WEB-3", "LEG-1", "WEB-2", "WEB-1");
        assertThat(keys(ana, filter(true, any, Set.of(), Set.of(), false, Set.of())))
                .containsExactly("LEG-1", "WEB-2", "WEB-1");
        assertThat(keys(ana, filter(false, Set.of(LEG), Set.of(), Set.of(), false, Set.of()))).containsExactly("LEG-1");
        assertThat(keys(ana, filter(false, any, Set.of(done), Set.of(), false, Set.of()))).containsExactly("WEB-2");
        assertThat(keys(ana, filter(false, any, Set.of(), Set.of(), true, Set.of()))).containsExactly("WEB-2");
        assertThat(keys(ana, filter(false, any, Set.of(), Set.of(ana), true, Set.of()))).containsExactly("LEG-1", "WEB-2");
        assertThat(keys(ana, filter(false, any, Set.of(), Set.of(minh), false, Set.of(Priority.URGENT, Priority.HIGH))))
                .containsExactly("WEB-3", "WEB-1");
        assertThat(keys(ana, filter(true, any, Set.of(), Set.of(minh), false, Set.of(Priority.HIGH)))).isEmpty();

        clock.advance(Duration.ofMinutes(1));
        service.edit(ana, ws, IssueKey.inAddress("WEB-1"), title("Touched"), ChangeSource.WEB);
        assertThat(keys(ana, filter(false, any, Set.of(), Set.of(), false, Set.of()))).startsWith("WEB-1");

        projectService.archive(ana, ws, LEG);
        assertThat(keys(ana, filter(false, any, Set.of(), Set.of(), false, Set.of()))).doesNotContain("LEG-1");
        assertThat(keys(ana, filter(false, Set.of(LEG), Set.of(), Set.of(), false, Set.of()))).containsExactly("LEG-1");
        assertThat(projectService.issueCounts(ana, ws).values()).containsExactlyInAnyOrder(3, 1);
    }

    @Test
    void openIssuesAreThoseNotDoneInActiveProjects() {
        create();
        create(ana, WEB, Optional.of(status("In Progress")), Priority.NONE, Optional.empty());
        create(ana, WEB, Optional.of(status("Done")), Priority.NONE, Optional.empty());
        create(ana, LEG, Optional.empty(), Priority.NONE, Optional.empty());
        assertThat(counter.count(ws).openIssues()).isEqualTo(3);
        projectService.archive(ana, ws, LEG);
        assertThat(counter.count(ws).openIssues()).isEqualTo(2);
    }

    @Test
    void aListStopsAtFiveHundred() {
        create();
        jdbc.sql("""
                insert into issue.issues (id, workspace_id, project_id, key, title, description, status_id, priority,
                                          creator_user_id, created_at, created_by, updated_at, updated_by)
                select gen_random_uuid(), i.workspace_id, i.project_id, 'WEB-' || n, 'Work ' || n, '', i.status_id,
                       'none', i.creator_user_id, now(), 'system', now(), 'system'
                from issue.issues i, generate_series(2, 501) n where i.workspace_id = ?""").param(ws.value()).update();
        IssueFilter all = filter(false, Set.of(), Set.of(), Set.of(), false, Set.of());
        assertThat(service.list(ana, ws, all).issues()).hasSize(500);
        assertThat(service.list(ana, ws, all).more()).isTrue();
        service.delete(ana, ws, IssueKey.inAddress("WEB-7"));
        assertThat(service.list(ana, ws, all).issues()).hasSize(500);
        assertThat(service.list(ana, ws, all).more()).isFalse();
    }

    @Test
    void aDeletedStatusTakesItsIssuesToTheChosenOneAlsoInArchivedProjects() {
        Status review = statusService.create(ana, ws, new StatusName("Code review"), StatusColor.PURPLE,
                StatusCategory.IN_PROGRESS);
        IssueKey active = create(ana, WEB, Optional.of(review.id()), Priority.NONE, Optional.empty());
        IssueKey old = create(ana, LEG, Optional.of(review.id()), Priority.NONE, Optional.empty());
        IssueKey other = create();
        projectService.archive(ana, ws, LEG);

        assertThatThrownBy(() -> statusService.delete(ana, ws, review.id(), Optional.empty(), ChangeSource.WEB))
                .isInstanceOfSatisfying(DomainException.class, e -> assertThat(e.code()).isEqualTo("status.in_use"));
        assertThat(statusService.issueCounts(ana, ws)).containsEntry(review.id(), 2);
        assertThat(service.get(ana, ws, active).events()).isEmpty();

        statusService.delete(ana, ws, review.id(), Optional.of(status("Done")), ChangeSource.WEB);
        for (IssueKey key : List.of(active, old)) {
            IssueDetails page = service.get(ana, ws, key);
            assertThat(page.view().status().name().value()).isEqualTo("Done");
            IssueEvent moved = page.events().getFirst();
            assertThat(page.events()).hasSize(1);
            assertThat(moved.statusFrom()).contains(new StatusName("Code review"));
            assertThat(moved.statusTo()).contains(new StatusName("Done"));
            assertThat(moved.actor()).isEqualTo(ana);
        }
        assertThat(service.get(ana, ws, other).events()).isEmpty();
    }

    @Test
    void anIssueCreatedWhileItsStatusIsDeletedMovesOrIsRefused() {
        StatusId done = status("Done");
        for (int round = 0; round < 15; round++) {
            StatusId review = statusService.create(ana, ws, new StatusName("Review " + round), StatusColor.PURPLE,
                    StatusCategory.IN_PROGRESS).id();
            List<String> refused = atOnce(3, i -> {
                if (i == 0) {
                    statusService.delete(ana, ws, review, Optional.of(done), ChangeSource.WEB);
                } else {
                    create(ana, WEB, Optional.of(review), Priority.NONE, Optional.empty());
                }
            });
            assertThat(refused).allMatch("status.not_found"::equals);
            assertThat(statusService.issueCounts(ana, ws)).doesNotContainKey(review);
        }
        int kept = statusService.issueCounts(ana, ws).getOrDefault(done, 0);
        assertThat(service.list(ana, ws, filter(false, Set.of(), Set.of(), Set.of(), false, Set.of())).issues())
                .hasSize(kept);
    }

    /** The race above, made certain: the issue has passed the check of its status and the row is written after the delete. */
    @Test
    void anIssueWrittenAfterItsStatusWentIsRefusedNotBroken() throws Exception {
        StatusId review = statusService.create(ana, ws, new StatusName("Code review"), StatusColor.PURPLE,
                StatusCategory.IN_PROGRESS).id();
        CountDownLatch locked = new CountDownLatch(1);
        CompletableFuture<Void> delete = CompletableFuture.runAsync(() -> transaction.executeWithoutResult(tx -> {
            statuses.lockForDelete(review);
            locked.countDown();
            try {
                Thread.sleep(700);
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
            statuses.delete(review);
        }), r -> new Thread(r).start());
        assertThat(locked.await(10, TimeUnit.SECONDS)).isTrue();
        assertThatThrownBy(() -> create(ana, WEB, Optional.of(review), Priority.NONE, Optional.empty()))
                .isInstanceOfSatisfying(DomainException.class, e -> assertThat(e.code()).isEqualTo("status.not_found"));
        delete.get(10, TimeUnit.SECONDS);
    }
}
