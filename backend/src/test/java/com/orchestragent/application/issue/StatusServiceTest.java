package com.orchestragent.application.issue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.application.workspace.WorkspaceAccess;
import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.MoveDirection;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueTitle;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.support.IssueFakes.InMemoryIssues;
import com.orchestragent.support.IssueFakes.InMemoryStatuses;
import com.orchestragent.support.WorkspaceFakes.InMemoryMembers;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

class StatusServiceTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");

    private final InMemoryMembers members = new InMemoryMembers();
    private final InMemoryStatuses statuses = new InMemoryStatuses();
    private final InMemoryIssues issues = new InMemoryIssues();
    private final StatusService service = new StatusService(statuses, issues, new WorkspaceAccess(members),
            UUID::randomUUID);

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

    private Status create(String name, StatusCategory category) {
        return service.create(ana, acme, new StatusName(name), StatusColor.PURPLE, category);
    }

    private void delete(UserId caller, StatusId status) {
        service.delete(caller, acme, status, Optional.empty(), ChangeSource.WEB);
    }

    private Issue issueIn(StatusId status, int number) {
        Issue issue = new Issue(new IssueId(UUID.randomUUID()), acme, new ProjectId(UUID.randomUUID()),
                new IssueKey(new ProjectKey("WEB"), number), new IssueTitle("Some work"), status, Priority.NONE,
                Optional.empty(), lena, T0, T0);
        issues.insert(issue, new IssueDescription(""));
        return issue;
    }

    private List<String> names() {
        return service.list(ana, acme).stream().map(s -> s.name().value()).toList();
    }

    private StatusId id(String name) {
        return service.list(ana, acme).stream().filter(s -> s.name().value().equals(name)).findFirst().orElseThrow()
                .id();
    }

    private Status recategorize(StatusId id, StatusCategory category) {
        return service.edit(ana, acme, id, Optional.empty(), Optional.empty(), Optional.of(category));
    }

    @Test
    void aWorkspaceStartsWithThreeStatusesAlsoWhenTheFirstUseIsAChange() {
        List<Status> first = service.list(lena, acme);
        assertThat(first).extracting(s -> s.name().value() + "/" + s.color().code() + "/" + s.category().code())
                .containsExactly("To do/grey/todo", "In Progress/blue/in_progress", "Done/green/done");
        assertThat(service.list(ana, acme)).isEqualTo(first);

        service.create(ana, studio, new StatusName("Ideas"), StatusColor.PINK, StatusCategory.TODO);
        assertThat(service.list(ana, studio)).extracting(s -> s.name().value())
                .containsExactly("To do", "Ideas", "In Progress", "Done");
    }

    @Test
    void aNewStatusIsTheLastOfItsCategory() {
        create("Code review", StatusCategory.IN_PROGRESS);
        create("Testing", StatusCategory.IN_PROGRESS);
        assertThat(names()).containsExactly("To do", "In Progress", "Code review", "Testing", "Done");
    }

    @Test
    void aPlainMemberSeesStatusesButChangesNothing() {
        StatusId todo = id("To do");
        List<Status> before = List.copyOf(statuses.rows);
        failsWith("status.forbidden", () -> service.create(lena, acme, new StatusName("Mine"), StatusColor.RED,
                StatusCategory.TODO));
        failsWith("status.forbidden", () -> service.edit(lena, acme, todo, Optional.of(new StatusName("Mine")),
                Optional.empty(), Optional.empty()));
        failsWith("status.forbidden", () -> service.move(lena, acme, todo, MoveDirection.UP));
        failsWith("status.forbidden", () -> delete(lena, todo));
        assertThat(statuses.rows).isEqualTo(before);
        assertThat(service.create(adam, acme, new StatusName("Ours"), StatusColor.RED, StatusCategory.TODO)).isNotNull();
    }

    @Test
    void outsidersGetNotFoundAndCreateNothing() {
        StatusId some = new StatusId(UUID.randomUUID());
        failsWith("workspace.not_found", () -> service.list(stranger, acme));
        failsWith("workspace.not_found", () -> service.create(stranger, acme, new StatusName("Mine"), StatusColor.RED,
                StatusCategory.TODO));
        failsWith("workspace.not_found", () -> service.edit(stranger, acme, some, Optional.empty(), Optional.empty(),
                Optional.empty()));
        failsWith("workspace.not_found", () -> service.move(stranger, acme, some, MoveDirection.UP));
        failsWith("workspace.not_found", () -> delete(stranger, some));
        assertThat(statuses.rows).isEmpty();
    }

    @Test
    void aNameIsUsedOnceIgnoringCaseButItsOwnCaseMayChange() {
        failsWith("status.name_taken", () -> create("in progress", StatusCategory.TODO));
        StatusId review = create("Code review", StatusCategory.IN_PROGRESS).id();
        failsWith("status.name_taken", () -> service.edit(ana, acme, review, Optional.of(new StatusName("DONE")),
                Optional.empty(), Optional.empty()));
        assertThat(service.edit(ana, acme, review, Optional.of(new StatusName("Code Review")), Optional.empty(),
                Optional.empty()).name().value()).isEqualTo("Code Review");
    }

    @Test
    void editingChangesOnlyWhatIsGivenAndKeepsThePlace() {
        StatusId review = create("Code review", StatusCategory.IN_PROGRESS).id();
        create("Testing", StatusCategory.IN_PROGRESS);
        Status edited = service.edit(ana, acme, review, Optional.empty(), Optional.of(StatusColor.TEAL), Optional.empty());
        assertThat(edited.name().value()).isEqualTo("Code review");
        assertThat(edited.color()).isEqualTo(StatusColor.TEAL);
        assertThat(recategorize(review, StatusCategory.IN_PROGRESS).category()).isEqualTo(StatusCategory.IN_PROGRESS);
        assertThat(names()).containsExactly("To do", "In Progress", "Code review", "Testing", "Done");
    }

    @Test
    void aStatusThatChangesCategoryBecomesTheLastOneThere() {
        StatusId review = create("Code review", StatusCategory.IN_PROGRESS).id();
        create("Released", StatusCategory.DONE);
        recategorize(review, StatusCategory.DONE);
        assertThat(names()).containsExactly("To do", "In Progress", "Done", "Released", "Code review");
    }

    @Test
    void twentyStatusesAtMost() {
        for (int i = 4; i <= 20; i++) {
            create("Status " + i, StatusCategory.TODO);
        }
        assertThat(names()).hasSize(20);
        failsWith("status.limit_reached", () -> create("One more", StatusCategory.TODO));
    }

    @Test
    void theLastStatusOfACategoryIsNeitherDeletedNorMovedAway() {
        for (String name : List.of("To do", "In Progress", "Done")) {
            failsWith("status.last_in_category", () -> delete(ana, id(name)));
        }
        failsWith("status.last_in_category", () -> recategorize(id("To do"), StatusCategory.DONE));
        create("Ideas", StatusCategory.TODO);
        delete(ana, id("To do"));
        assertThat(names()).containsExactly("Ideas", "In Progress", "Done");
    }

    @Test
    void movingStaysInsideTheCategory() {
        create("Code review", StatusCategory.IN_PROGRESS);
        create("Testing", StatusCategory.IN_PROGRESS);
        assertThat(service.move(adam, acme, id("Testing"), MoveDirection.UP)).extracting(s -> s.name().value())
                .containsExactly("To do", "In Progress", "Testing", "Code review", "Done");
        service.move(ana, acme, id("In Progress"), MoveDirection.DOWN);
        assertThat(names()).containsExactly("To do", "Testing", "In Progress", "Code review", "Done");

        List<Status> before = service.list(ana, acme);
        assertThat(service.move(ana, acme, id("Testing"), MoveDirection.UP)).isEqualTo(before);
        assertThat(service.move(ana, acme, id("Code review"), MoveDirection.DOWN)).isEqualTo(before);
        assertThat(service.move(ana, acme, id("To do"), MoveDirection.UP)).isEqualTo(before);
        assertThat(service.move(ana, acme, id("Done"), MoveDirection.DOWN)).isEqualTo(before);
    }

    @Test
    void theOrderSurvivesADelete() {
        create("Code review", StatusCategory.IN_PROGRESS);
        create("Testing", StatusCategory.IN_PROGRESS);
        delete(ana, id("Code review"));
        create("Deploying", StatusCategory.IN_PROGRESS);
        service.move(ana, acme, id("Deploying"), MoveDirection.UP);
        assertThat(names()).containsExactly("To do", "In Progress", "Deploying", "Testing", "Done");
    }

    @Test
    void aStatusOfAnotherWorkspaceIsNotFound() {
        StatusId theirs = service.list(ana, studio).get(0).id();
        failsWith("status.not_found", () -> recategorize(theirs, StatusCategory.DONE));
        failsWith("status.not_found", () -> service.move(ana, acme, theirs, MoveDirection.UP));
        failsWith("status.not_found", () -> delete(ana, theirs));
    }

    @Test
    void aStatusWithIssuesIsDeletedOnlyWhenTheyHaveSomewhereToGo() {
        StatusId review = create("Code review", StatusCategory.IN_PROGRESS).id();
        StatusId done = id("Done");
        Issue first = issueIn(review, 1);
        Issue second = issueIn(review, 2);
        Issue elsewhere = issueIn(id("To do"), 3);
        assertThat(service.issueCounts(lena, acme)).containsEntry(review, 2).doesNotContainKey(done);

        failsWith("status.in_use", () -> delete(adam, review));
        failsWith("status.not_found", () -> service.delete(adam, acme, review, Optional.of(review), ChangeSource.WEB));
        failsWith("status.not_found", () -> service.delete(adam, acme, review,
                Optional.of(new StatusId(UUID.randomUUID())), ChangeSource.WEB));
        failsWith("status.forbidden", () -> service.delete(lena, acme, review, Optional.of(done), ChangeSource.WEB));
        assertThat(names()).contains("Code review");
        assertThat(issues.events).isEmpty();

        service.delete(adam, acme, review, Optional.of(done), ChangeSource.WEB);
        assertThat(names()).containsExactly("To do", "In Progress", "Done");
        assertThat(service.issueCounts(lena, acme)).containsEntry(done, 2);
        assertThat(issues.events).extracting(IssueEvent::issueId).containsExactly(first.id(), second.id());
        assertThat(issues.events).allSatisfy(e -> {
            assertThat(e.actor()).isEqualTo(adam);
            assertThat(e.statusFrom()).contains(new StatusName("Code review"));
            assertThat(e.statusTo()).contains(new StatusName("Done"));
        });
        assertThat(issues.events(elsewhere.id())).isEmpty();
    }

    @Test
    void onlyMembersSeeHowManyIssuesThereAre() {
        failsWith("workspace.not_found", () -> service.issueCounts(stranger, acme));
    }
}
