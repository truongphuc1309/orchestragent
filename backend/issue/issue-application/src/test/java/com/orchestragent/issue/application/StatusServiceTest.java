package com.orchestragent.issue.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.issue.application.Fakes.FakeAccess;
import com.orchestragent.issue.application.Fakes.FakeAgents;
import com.orchestragent.issue.application.Fakes.FakeUsers;
import com.orchestragent.issue.application.Fakes.InMemoryIssues;
import com.orchestragent.issue.application.Fakes.InMemoryNumbers;
import com.orchestragent.issue.application.Fakes.InMemoryProjects;
import com.orchestragent.issue.application.Fakes.InMemoryStatuses;
import com.orchestragent.issue.application.IssueService.CreateIssue;
import com.orchestragent.issue.application.StatusService.CreateStatus;
import com.orchestragent.issue.application.StatusService.UpdateStatus;
import com.orchestragent.issue.application.Views.IssueView;
import com.orchestragent.issue.application.Views.StatusView;
import com.orchestragent.issue.contract.StatusChanged;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.issue.domain.StatusId;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StatusServiceTest {

    private final InMemoryIssues issues = new InMemoryIssues();
    private final InMemoryProjects projects = new InMemoryProjects();
    private final InMemoryStatuses statuses = new InMemoryStatuses();
    private final FakeAccess access = new FakeAccess();
    private final FakeUsers users = new FakeUsers();
    private final FakeAgents agents = new FakeAgents();
    private final List<Object> published = new ArrayList<>();
    private final IssueEvents events = new IssueEvents(published::add, Fakes.clock());
    private final Workflow workflow = new Workflow(statuses, Fakes.clock());
    private final StatusService service =
            new StatusService(statuses, issues, access, workflow, events, Fakes.clock());
    private final IssueService issueService = new IssueService(
            issues, projects, new InMemoryNumbers(projects), access, agents, new ActorNames(users, agents), workflow, events, Fakes.clock());

    private final UUID workspace = UUID.randomUUID();
    private final UUID otherWorkspace = UUID.randomUUID();
    private final UUID owner = users.add("Olivia").id();
    private final UUID admin = users.add("Adam").id();
    private final UUID member = users.add("Mia").id();
    private final UUID outsider = users.add("Otto").id();

    {
        access.join(workspace, owner, WorkspaceRole.OWNER);
        access.join(workspace, admin, WorkspaceRole.ADMIN);
        access.join(workspace, member, WorkspaceRole.MEMBER);
        access.join(otherWorkspace, outsider, WorkspaceRole.OWNER);
    }

    private UUID idOf(String name) {
        return statuses.named(workspace, name);
    }

    private StatusView add(String name, StatusCategory category) {
        return service.create(admin, workspace, new CreateStatus(name, StatusColor.PURPLE, category));
    }

    private IssueView issueIn(String title, UUID statusId) {
        return issueService.create(member, workspace, new CreateIssue(projects.defaultIn(workspace), title, null, statusId, null, null));
    }

    private List<String> names() {
        return service.list(member, workspace).stream().map(StatusView::name).toList();
    }

    private List<StatusChanged> statusEvents() {
        return published.stream().filter(StatusChanged.class::isInstance).map(StatusChanged.class::cast).toList();
    }

    private List<String> column(UUID statusId) {
        return issues.findByStatus(workspace, new StatusId(statusId)).stream().map(Issue::title).toList();
    }

    // ---- list --------------------------------------------------------------------------------------------

    @Test
    void aNewWorkspaceListsToDoInProgressAndDone() {
        List<StatusView> listed = service.list(member, workspace);

        assertThat(listed).extracting(StatusView::name).containsExactly("To do", "In Progress", "Done");
        assertThat(listed).extracting(StatusView::category)
                .containsExactly(StatusCategory.TODO, StatusCategory.IN_PROGRESS, StatusCategory.DONE);
        assertThat(listed).extracting(StatusView::color)
                .containsExactly(StatusColor.GRAY, StatusColor.BLUE, StatusColor.GREEN);
        assertThat(listed).extracting(StatusView::issueCount).containsOnly(0L);
    }

    @Test
    void listingTwiceDoesNotAddTheStartingStatusesAgain() {
        service.list(member, workspace);

        assertThat(names()).hasSize(3);
    }

    @Test
    void theListCountsTheIssuesOfEachStatus() {
        issueIn("a", idOf("To do"));
        issueIn("b", idOf("To do"));
        issueIn("c", idOf("Done"));

        assertThat(service.list(member, workspace)).extracting(StatusView::issueCount).containsExactly(2L, 0L, 1L);
    }

    @Test
    void theStatusesOfOneWorkspaceAreNotThoseOfAnother() {
        service.create(owner, workspace, new CreateStatus("Review", StatusColor.RED, StatusCategory.IN_PROGRESS));

        assertThat(service.list(outsider, otherWorkspace)).extracting(StatusView::name)
                .containsExactly("To do", "In Progress", "Done");
    }

    @Test
    void anOutsiderCannotListTheStatuses() {
        assertThatThrownBy(() -> service.list(outsider, workspace)).isInstanceOf(NotFoundException.class);
    }

    // ---- create ------------------------------------------------------------------------------------------

    @Test
    void anAdminAddsAStatusAtTheEndOfTheBoard() {
        StatusView created = service.create(admin, workspace, new CreateStatus("  Code review  ", StatusColor.PURPLE, StatusCategory.IN_PROGRESS));

        assertThat(created.name()).isEqualTo("Code review");
        assertThat(created.color()).isEqualTo(StatusColor.PURPLE);
        assertThat(created.category()).isEqualTo(StatusCategory.IN_PROGRESS);
        assertThat(created.position()).isEqualTo(4);
        assertThat(created.issueCount()).isZero();
        assertThat(names()).containsExactly("To do", "In Progress", "Done", "Code review");
        assertThat(statusEvents()).singleElement().satisfies(event -> {
            assertThat(event.workspaceId()).isEqualTo(workspace);
            assertThat(event.statusId()).isEqualTo(created.id());
        });
    }

    @Test
    void anOwnerCanAddAStatusToo() {
        assertThat(service.create(owner, workspace, new CreateStatus("QA", StatusColor.TEAL, StatusCategory.TODO)).name())
                .isEqualTo("QA");
    }

    @Test
    void aMemberCannotAddEditReorderOrDeleteStatuses() {
        UUID todo = idOf("To do");

        assertThatThrownBy(() -> service.create(member, workspace, new CreateStatus("QA", StatusColor.TEAL, StatusCategory.TODO)))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.update(member, workspace, todo, new UpdateStatus("Backlog", null, null)))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.reorder(member, workspace, List.of(todo)))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.delete(member, workspace, todo, null)).isInstanceOf(ForbiddenException.class);

        assertThat(names()).containsExactly("To do", "In Progress", "Done");
        assertThat(published).isEmpty();
    }

    @Test
    void anOutsiderCannotChangeStatusesAndLearnsNothingAboutTheWorkspace() {
        assertThatThrownBy(() -> service.create(outsider, workspace, new CreateStatus("QA", StatusColor.TEAL, StatusCategory.TODO)))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void aNameIsUniqueInTheWorkspaceIgnoringCase() {
        add("Review", StatusCategory.IN_PROGRESS);

        for (String taken : new String[] {"Review", "review", "  REVIEW ", "to do"}) {
            assertThatThrownBy(() -> add(taken, StatusCategory.TODO))
                    .as(taken)
                    .isInstanceOf(ConflictException.class)
                    .extracting("code")
                    .isEqualTo("status.name_taken");
        }
        assertThat(names()).hasSize(4);
    }

    @Test
    void theSameNameIsFineInAnotherWorkspace() {
        add("Review", StatusCategory.IN_PROGRESS);

        assertThat(service.create(outsider, otherWorkspace, new CreateStatus("Review", StatusColor.RED, StatusCategory.TODO)).name())
                .isEqualTo("Review");
    }

    @Test
    void aBadNameColourOrCategoryIsRefused() {
        assertThatThrownBy(() -> add("   ", StatusCategory.TODO))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("status.invalid_name");
        assertThatThrownBy(() -> add("x".repeat(31), StatusCategory.TODO)).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.create(admin, workspace, new CreateStatus("QA", null, StatusCategory.TODO)))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("status.invalid_color");
        assertThatThrownBy(() -> service.create(admin, workspace, new CreateStatus("QA", StatusColor.RED, null)))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("status.invalid_category");
        assertThat(names()).hasSize(3);
    }

    @Test
    void aWorkspaceHasAtMostTwentyStatuses() {
        for (int i = 4; i <= StatusService.MAX_STATUSES; i++) {
            add("Status " + i, StatusCategory.IN_PROGRESS);
        }

        assertThatThrownBy(() -> add("One too many", StatusCategory.TODO))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("status.limit_reached");
        assertThat(names()).hasSize(StatusService.MAX_STATUSES);
    }

    // ---- update ------------------------------------------------------------------------------------------

    @Test
    void anAdminRenamesRecoloursAndChangesTheCategory() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        published.clear();

        StatusView updated = service.update(admin, workspace, review, new UpdateStatus("Ready", StatusColor.ORANGE, StatusCategory.TODO));

        assertThat(updated.name()).isEqualTo("Ready");
        assertThat(updated.color()).isEqualTo(StatusColor.ORANGE);
        assertThat(updated.category()).isEqualTo(StatusCategory.TODO);
        assertThat(names()).containsExactly("To do", "In Progress", "Done", "Ready");
        assertThat(statusEvents()).singleElement().satisfies(event -> assertThat(event.statusId()).isEqualTo(review));
    }

    @Test
    void anIssueShowsTheNewNameAndColourOfItsStatus() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        IssueView issue = issueIn("Watch me", review);

        service.update(admin, workspace, review, new UpdateStatus("Ready", StatusColor.RED, null));

        IssueView seen = issueService.get(member, workspace, issue.id());
        assertThat(seen.status().id()).isEqualTo(review);
        assertThat(seen.status().name()).isEqualTo("Ready");
        assertThat(seen.status().color()).isEqualTo(StatusColor.RED);
    }

    @Test
    void changingNothingPublishesNothing() {
        UUID todo = idOf("To do");
        published.clear();

        service.update(admin, workspace, todo, new UpdateStatus("To do", StatusColor.GRAY, StatusCategory.TODO));
        service.update(admin, workspace, todo, new UpdateStatus(null, null, null));

        assertThat(published).isEmpty();
    }

    @Test
    void aStatusMayChangeTheCaseOfItsOwnName() {
        UUID todo = idOf("To do");

        assertThat(service.update(admin, workspace, todo, new UpdateStatus("TO DO", null, null)).name()).isEqualTo("TO DO");
    }

    @Test
    void renamingToTheNameOfAnotherStatusIsAConflict() {
        UUID todo = idOf("To do");

        assertThatThrownBy(() -> service.update(admin, workspace, todo, new UpdateStatus("done", null, null)))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("status.name_taken");
        assertThat(names()).containsExactly("To do", "In Progress", "Done");
    }

    @Test
    void theOnlyStatusOfACategoryCannotLeaveIt() {
        UUID inProgress = idOf("In Progress");

        assertThatThrownBy(() -> service.update(admin, workspace, inProgress, new UpdateStatus(null, null, StatusCategory.DONE)))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("status.last_in_category");
        assertThat(service.list(member, workspace)).extracting(StatusView::category)
                .containsExactly(StatusCategory.TODO, StatusCategory.IN_PROGRESS, StatusCategory.DONE);
    }

    @Test
    void aStatusMayLeaveACategoryThatKeepsAnother() {
        UUID extra = add("Extra", StatusCategory.DONE).id();

        assertThat(service.update(admin, workspace, extra, new UpdateStatus(null, null, StatusCategory.IN_PROGRESS)).category())
                .isEqualTo(StatusCategory.IN_PROGRESS);
    }

    @Test
    void aFailedUpdateChangesNothing() {
        UUID todo = idOf("To do");

        assertThatThrownBy(() -> service.update(admin, workspace, todo, new UpdateStatus("Backlog", StatusColor.RED, StatusCategory.DONE)))
                .isInstanceOf(ConflictException.class);

        StatusView still = service.list(member, workspace).get(0);
        assertThat(still.name()).isEqualTo("To do");
        assertThat(still.color()).isEqualTo(StatusColor.GRAY);
        assertThat(published).isEmpty();
    }

    @Test
    void anUnknownStatusOrOneOfAnotherWorkspaceIsNotFound() {
        UUID foreign = statuses.named(otherWorkspace, "To do");

        assertThatThrownBy(() -> service.update(admin, workspace, UUID.randomUUID(), new UpdateStatus("X", null, null)))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.update(admin, workspace, foreign, new UpdateStatus("X", null, null)))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.delete(admin, workspace, foreign, null)).isInstanceOf(NotFoundException.class);
    }

    // ---- delete ------------------------------------------------------------------------------------------

    @Test
    void aStatusWithoutIssuesIsDeletedAndTheOthersCloseTheGap() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        UUID qa = add("QA", StatusCategory.IN_PROGRESS).id();
        published.clear();

        service.delete(admin, workspace, review, null);

        assertThat(service.list(member, workspace)).extracting(StatusView::name, StatusView::position)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("To do", 1),
                        org.assertj.core.groups.Tuple.tuple("In Progress", 2),
                        org.assertj.core.groups.Tuple.tuple("Done", 3),
                        org.assertj.core.groups.Tuple.tuple("QA", 4));
        assertThat(statusEvents()).singleElement().satisfies(event -> assertThat(event.statusId()).isEqualTo(review));
        assertThat(statuses.find(workspace, new StatusId(qa))).isPresent();
    }

    @Test
    void aStatusWithIssuesCannotBeDeletedWithoutSayingWhereTheyGo() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        issueIn("a", review);
        published.clear();

        assertThatThrownBy(() -> service.delete(admin, workspace, review, null))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("status.in_use");

        assertThat(names()).contains("Review");
        assertThat(column(review)).containsExactly("a");
        assertThat(published).isEmpty();
    }

    @Test
    void theIssuesOfADeletedStatusMoveToTheBottomOfTheChosenColumnInTheirOldOrder() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        UUID inProgress = idOf("In Progress");
        issueIn("already here", inProgress);
        issueIn("first", review);
        issueIn("second", review);

        service.delete(admin, workspace, review, inProgress);

        assertThat(column(inProgress)).containsExactly("already here", "first", "second");
        assertThat(names()).doesNotContain("Review");
    }

    @Test
    void movingIssuesIntoAnEmptyColumnKeepsTheirOrder() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        issueIn("one", review);
        issueIn("two", review);

        service.delete(admin, workspace, review, idOf("Done"));

        assertThat(column(idOf("Done"))).containsExactly("one", "two");
    }

    @Test
    void movedIssuesStopNeedingAttention() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        IssueView issue = issueIn("flagged", review);
        issues.find(workspace, new IssueId(issue.id())).orElseThrow().attend(Attention.REVIEW, Fakes.clock().instant());

        service.delete(admin, workspace, review, idOf("In Progress"));

        assertThat(issueService.get(member, workspace, issue.id()).attention()).isNull();
    }

    @Test
    void issuesCannotMoveToTheStatusBeingDeletedOrToOneThatIsNotThere() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        issueIn("a", review);
        UUID foreign = statuses.named(otherWorkspace, "To do");

        for (UUID target : new UUID[] {review, UUID.randomUUID(), foreign}) {
            assertThatThrownBy(() -> service.delete(admin, workspace, review, target))
                    .isInstanceOf(ValidationException.class)
                    .extracting("code")
                    .isEqualTo("status.invalid_move_target");
        }
        assertThat(column(review)).containsExactly("a");
        assertThat(names()).contains("Review");
    }

    @Test
    void theLastStatusOfACategoryCannotBeDeleted() {
        for (String name : new String[] {"To do", "In Progress", "Done"}) {
            assertThatThrownBy(() -> service.delete(admin, workspace, idOf(name), null))
                    .as(name)
                    .isInstanceOf(ConflictException.class)
                    .extracting("code")
                    .isEqualTo("status.last_in_category");
        }
        assertThat(names()).hasSize(3);
    }

    @Test
    void aStatusCanBeDeletedOnceAnotherOfItsCategoryExists() {
        UUID extraDone = add("Released", StatusCategory.DONE).id();

        service.delete(admin, workspace, idOf("Done"), null);

        assertThat(names()).containsExactly("To do", "In Progress", "Released");
        assertThat(statuses.find(workspace, new StatusId(extraDone))).isPresent();
    }

    // ---- reorder -----------------------------------------------------------------------------------------

    @Test
    void anAdminReordersTheBoard() {
        UUID todo = idOf("To do");
        UUID inProgress = idOf("In Progress");
        UUID done = idOf("Done");
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        published.clear();

        List<StatusView> reordered = service.reorder(admin, workspace, List.of(review, todo, inProgress, done));

        assertThat(reordered).extracting(StatusView::name).containsExactly("Review", "To do", "In Progress", "Done");
        assertThat(reordered).extracting(StatusView::position).containsExactly(1, 2, 3, 4);
        assertThat(names()).containsExactly("Review", "To do", "In Progress", "Done");
        assertThat(statusEvents()).hasSize(1);
    }

    @Test
    void theFirstStatusOfACategoryFollowsTheBoardOrder() {
        UUID review = add("Review", StatusCategory.IN_PROGRESS).id();
        UUID todo = idOf("To do");
        UUID inProgress = idOf("In Progress");
        UUID done = idOf("Done");
        service.reorder(admin, workspace, List.of(todo, review, inProgress, done));

        IssueView issue = issueIn("Starts", todo);
        new AgentRunReactions(issues, new Fakes.InMemoryComments(), workflow, events, Fakes.clock(), new AttachmentLinker(new Fakes.InMemoryAttachments()))
                .taskStarted(workspace, issue.id(), UUID.randomUUID());

        assertThat(issueService.get(member, workspace, issue.id()).status().id()).isEqualTo(review);
    }

    @Test
    void reorderingToTheSameOrderPublishesNothing() {
        List<UUID> same = service.list(member, workspace).stream().map(StatusView::id).toList();
        published.clear();

        service.reorder(admin, workspace, same);

        assertThat(published).isEmpty();
    }

    @Test
    void anOrderThatDoesNotListEveryStatusExactlyOnceIsRefused() {
        UUID todo = idOf("To do");
        UUID inProgress = idOf("In Progress");
        UUID done = idOf("Done");
        UUID foreign = statuses.named(otherWorkspace, "To do");

        for (List<UUID> wrong : List.of(
                List.of(todo, inProgress),
                List.of(todo, inProgress, done, UUID.randomUUID()),
                List.of(todo, todo, done),
                List.of(todo, inProgress, foreign),
                List.<UUID>of())) {
            assertThatThrownBy(() -> service.reorder(admin, workspace, wrong))
                    .isInstanceOf(ValidationException.class)
                    .extracting("code")
                    .isEqualTo("status.invalid_order");
        }
        assertThatThrownBy(() -> service.reorder(admin, workspace, null)).isInstanceOf(ValidationException.class);
        assertThat(names()).containsExactly("To do", "In Progress", "Done");
    }
}
