package com.orchestragent.issue.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.issue.application.Fakes.FakeAccess;
import com.orchestragent.issue.application.Fakes.FakeAgents;
import com.orchestragent.issue.application.Fakes.FakeUsers;
import com.orchestragent.issue.application.Fakes.InMemoryComments;
import com.orchestragent.issue.application.Fakes.InMemoryIssues;
import com.orchestragent.issue.application.Fakes.InMemoryNumbers;
import com.orchestragent.issue.application.Fakes.InMemoryProjects;
import com.orchestragent.issue.application.Fakes.InMemoryStatuses;
import com.orchestragent.issue.application.IssueService.CreateIssue;
import com.orchestragent.issue.application.Views.IssueView;
import com.orchestragent.issue.contract.ActorType;
import com.orchestragent.issue.contract.CommentAdded;
import com.orchestragent.issue.contract.IssueUpdated;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** The review gate: a person decides what happens to work an agent finished. */
class ReviewServiceTest {

    private final InMemoryIssues issues = new InMemoryIssues();

    private final InMemoryProjects projects = new InMemoryProjects();
    private final InMemoryComments comments = new InMemoryComments();
    private final InMemoryStatuses statuses = new InMemoryStatuses();
    private final FakeAccess access = new FakeAccess();
    private final FakeUsers users = new FakeUsers();
    private final FakeAgents agents = new FakeAgents();
    private final List<Object> published = new ArrayList<>();
    private final IssueEvents events = new IssueEvents(published::add, Fakes.clock());
    private final Workflow workflow = new Workflow(statuses, Fakes.clock());
    private final IssueService issueService = new IssueService(
            issues, projects, new InMemoryNumbers(projects), access, agents, new ActorNames(users, agents), workflow, events, Fakes.clock());
    private final ReviewService service =
            new ReviewService(issues, comments, access, issueService, workflow, events, Fakes.clock());

    private final UUID workspace = UUID.randomUUID();
    private final UUID otherWorkspace = UUID.randomUUID();
    private final UUID reviewer = users.add("Rita").id();
    private final UUID outsider = users.add("Otto").id();

    {
        access.join(workspace, reviewer, WorkspaceRole.MEMBER);
        access.join(otherWorkspace, outsider, WorkspaceRole.OWNER);
        access.join(otherWorkspace, reviewer, WorkspaceRole.MEMBER);
    }

    private UUID todo() {
        return statuses.named(workspace, "To do");
    }

    private UUID inProgress() {
        return statuses.named(workspace, "In Progress");
    }

    private UUID done() {
        return statuses.named(workspace, "Done");
    }

    /** An issue in {@code statusId}; with {@code attention} it is one the agent finished (or failed). */
    private IssueView issueIn(UUID statusId, Attention attention) {
        IssueView created = issueService.create(reviewer, workspace, new CreateIssue(projects.defaultIn(workspace), "Work", null, statusId, null, null));
        if (attention != null) {
            stored(created).attend(attention, Fakes.clock().instant());
        }
        published.clear();
        return created;
    }

    private IssueView awaitingReview() {
        return issueIn(inProgress(), Attention.REVIEW);
    }

    private Issue stored(IssueView issue) {
        return issues.find(workspace, new IssueId(issue.id())).orElseThrow();
    }

    // ---- approve -----------------------------------------------------------------------------------------

    @Test
    void approvingMovesAnIssueAwaitingReviewToDoneAndSettlesTheReview() {
        IssueView issue = awaitingReview();

        IssueView approved = service.approve(reviewer, workspace, issue.id());

        assertThat(approved.status().id()).isEqualTo(done());
        assertThat(approved.status().category()).isEqualTo(StatusCategory.DONE);
        assertThat(approved.attention()).isNull();
        assertThat(stored(issue).statusId().value()).isEqualTo(done());
        assertThat(published).filteredOn(IssueUpdated.class::isInstance).singleElement().satisfies(event -> {
            IssueUpdated updated = (IssueUpdated) event;
            assertThat(updated.statusId()).isEqualTo(done());
            assertThat(updated.actorType()).isEqualTo(ActorType.MEMBER);
            assertThat(updated.actorId()).isEqualTo(reviewer);
        });
    }

    @Test
    void approvingGoesToTheFirstDoneStatusOfTheBoard() {
        UUID first = done();
        Status released = Status.create(workspace, "Released", StatusColor.TEAL, StatusCategory.DONE, 4, Fakes.clock().instant());
        statuses.save(released);
        IssueView issue = awaitingReview();

        IssueView approved = service.approve(reviewer, workspace, issue.id());

        assertThat(approved.status().id()).isEqualTo(first);
    }

    @Test
    void theApprovedIssueGoesToTheBottomOfTheDoneColumn() {
        IssueView earlier = issueService.create(reviewer, workspace, new CreateIssue(projects.defaultIn(workspace), "Earlier", null, done(), null, null));
        IssueView issue = awaitingReview();

        service.approve(reviewer, workspace, issue.id());

        assertThat(stored(issue).position()).isGreaterThan(stored(earlier).position());
    }

    @Test
    void onlyAnIssueAwaitingReviewCanBeApproved() {
        IssueView plain = issueIn(inProgress(), null);
        IssueView failed = issueIn(inProgress(), Attention.FAILED);
        IssueView closed = issueIn(done(), null);

        for (IssueView issue : List.of(plain, failed, closed)) {
            UUID before = stored(issue).statusId().value();

            assertThatThrownBy(() -> service.approve(reviewer, workspace, issue.id()))
                    .isInstanceOf(ConflictException.class)
                    .extracting("code")
                    .isEqualTo("issue.not_in_review");
            assertThat(stored(issue).statusId().value()).isEqualTo(before);
        }
        assertThat(published).isEmpty();
    }

    @Test
    void approvingTwiceIsAConflictTheSecondTime() {
        IssueView issue = awaitingReview();
        service.approve(reviewer, workspace, issue.id());

        assertThatThrownBy(() -> service.approve(reviewer, workspace, issue.id())).isInstanceOf(ConflictException.class);
    }

    // ---- request changes ---------------------------------------------------------------------------------

    @Test
    void requestingChangesSendsTheIssueBackToTheFirstToDoStatusWithTheReviewersComment() {
        IssueView issue = awaitingReview();

        IssueView sentBack = service.requestChanges(reviewer, workspace, issue.id(), "  Please add a test.\n\nAnd fix the typo. ");

        assertThat(sentBack.status().id()).isEqualTo(todo());
        assertThat(sentBack.attention()).isNull();
        assertThat(stored(issue).statusId().value()).isEqualTo(todo());
        List<Comment> written = comments.findByIssue(workspace, new IssueId(issue.id()));
        assertThat(written).singleElement().satisfies(comment -> {
            assertThat(comment.body()).isEqualTo("Please add a test.\n\nAnd fix the typo.");
            assertThat(comment.authorType()).isEqualTo(com.orchestragent.issue.domain.ActorType.MEMBER);
            assertThat(comment.authorId()).isEqualTo(reviewer);
        });
    }

    @Test
    void sendingBackAnIssueThatSitsInAToDoStatusStillSettlesTheReview() {
        IssueView issue = issueIn(todo(), Attention.REVIEW);

        IssueView sentBack = service.requestChanges(reviewer, workspace, issue.id(), "Redo it.");

        assertThat(sentBack.status().id()).isEqualTo(todo());
        assertThat(sentBack.attention()).isNull();
    }

    @Test
    void theCommentEventSaysChangesWereRequestedSoTheAgentIsAskedToReworkItsResult() {
        IssueView issue = awaitingReview();

        service.requestChanges(reviewer, workspace, issue.id(), "Redo it.");

        assertThat(published).filteredOn(CommentAdded.class::isInstance).singleElement().satisfies(event -> {
            CommentAdded added = (CommentAdded) event;
            assertThat(added.changesRequested()).isTrue();
            assertThat(added.authorType()).isEqualTo(ActorType.MEMBER);
        });
        assertThat(published).filteredOn(IssueUpdated.class::isInstance).singleElement().satisfies(event ->
                assertThat(((IssueUpdated) event).statusId()).isEqualTo(todo()));
    }

    @Test
    void theCommentIsRequiredAndNothingChangesWithoutIt() {
        IssueView issue = awaitingReview();

        for (String blank : new String[] {null, "", "   \n  "}) {
            assertThatThrownBy(() -> service.requestChanges(reviewer, workspace, issue.id(), blank))
                    .isInstanceOf(ValidationException.class);
        }

        assertThat(stored(issue).attention()).isEqualTo(Attention.REVIEW);
        assertThat(stored(issue).statusId().value()).isEqualTo(inProgress());
        assertThat(comments.stored).isEmpty();
        assertThat(published).isEmpty();
    }

    @Test
    void anOverlongCommentIsRefused() {
        IssueView issue = awaitingReview();

        assertThatThrownBy(() -> service.requestChanges(reviewer, workspace, issue.id(), "x".repeat(Comment.MAX_BODY_LENGTH + 1)))
                .isInstanceOf(ValidationException.class);
        assertThat(stored(issue).attention()).isEqualTo(Attention.REVIEW);
    }

    @Test
    void onlyAnIssueAwaitingReviewCanBeSentBackAndNoCommentIsLeftBehind() {
        IssueView issue = issueIn(done(), null);

        assertThatThrownBy(() -> service.requestChanges(reviewer, workspace, issue.id(), "Redo it."))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("issue.not_in_review");

        assertThat(comments.stored).isEmpty();
        assertThat(stored(issue).statusId().value()).isEqualTo(done());
    }

    // ---- who may review ----------------------------------------------------------------------------------

    @Test
    void anOutsiderCannotApproveOrSendBackAnything() {
        IssueView issue = awaitingReview();

        assertThatThrownBy(() -> service.approve(outsider, workspace, issue.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.requestChanges(outsider, workspace, issue.id(), "No."))
                .isInstanceOf(NotFoundException.class);

        assertThat(stored(issue).attention()).isEqualTo(Attention.REVIEW);
        assertThat(comments.stored).isEmpty();
    }

    @Test
    void anIssueOfAnotherWorkspaceCannotBeReviewedThroughThisOne() {
        IssueView issue = awaitingReview();

        assertThatThrownBy(() -> service.approve(reviewer, otherWorkspace, issue.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.requestChanges(reviewer, otherWorkspace, issue.id(), "No."))
                .isInstanceOf(NotFoundException.class);
        assertThat(stored(issue).attention()).isEqualTo(Attention.REVIEW);
    }

    @Test
    void anUnknownIssueIsNotFound() {
        assertThatThrownBy(() -> service.approve(reviewer, workspace, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }
}
