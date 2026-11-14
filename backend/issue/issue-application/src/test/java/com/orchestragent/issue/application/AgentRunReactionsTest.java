package com.orchestragent.issue.application;

import static org.assertj.core.api.Assertions.assertThat;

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
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** What an issue does when the work of its agent starts, finishes or fails. */
class AgentRunReactionsTest {

    private final InMemoryIssues issues = new InMemoryIssues();

    private final InMemoryProjects projects = new InMemoryProjects();
    private final InMemoryComments comments = new InMemoryComments();
    private final FakeAccess access = new FakeAccess();
    private final FakeUsers users = new FakeUsers();
    private final FakeAgents agents = new FakeAgents();
    private final List<Object> published = new ArrayList<>();
    private final IssueEvents events = new IssueEvents(published::add, Fakes.clock());
    private final InMemoryStatuses statuses = new InMemoryStatuses();
    private final Fakes.InMemoryAttachments attachments = new Fakes.InMemoryAttachments();
    private final Workflow workflow = new Workflow(statuses, Fakes.clock());
    private final IssueService issueService = new IssueService(
            issues, projects, new InMemoryNumbers(projects), access, agents, new ActorNames(users, agents), workflow, events, Fakes.clock());
    private final AgentRunReactions reactions = new AgentRunReactions(issues, comments, workflow, events, Fakes.clock(), new AttachmentLinker(attachments));

    private final UUID workspace = UUID.randomUUID();
    private final UUID member = users.add("Mia").id();
    private final UUID agentId = agents.add("Builder");
    private final IssueView issue;

    {
        access.join(workspace, member, WorkspaceRole.MEMBER);
        issue = issueService.create(member, workspace, new CreateIssue(projects.defaultIn(workspace), "Fix it", null, todo(), null, null));
        published.clear();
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

    /** A second status of the "in progress" category, placed after the starting ones. */
    private UUID codeReview() {
        statuses.named(workspace, "To do");
        Status added = Status.create(workspace, "Code review", StatusColor.PURPLE, StatusCategory.IN_PROGRESS, 4, Fakes.clock().instant());
        statuses.save(added);
        return added.id().value();
    }

    private void moveIssueTo(UUID statusId) {
        stored().moveTo(new com.orchestragent.issue.domain.StatusId(statusId), 1, Fakes.clock().instant());
    }

    private Issue stored() {
        return issues.find(workspace, new IssueId(issue.id())).orElseThrow();
    }

    private List<Comment> commentsOnIssue() {
        return comments.findByIssue(workspace, new IssueId(issue.id()));
    }

    // ---- started -----------------------------------------------------------------------------------------

    @Test
    void whenTheAgentStartsTheIssueMovesToTheFirstInProgressStatus() {
        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(stored().statusId().value()).isEqualTo(inProgress());
        assertThat(published).filteredOn(IssueUpdated.class::isInstance).singleElement().satisfies(event -> {
            IssueUpdated updated = (IssueUpdated) event;
            assertThat(updated.statusId()).isEqualTo(inProgress());
            assertThat(updated.changedFields()).contains("status");
            assertThat(updated.actorType()).isEqualTo(ActorType.AGENT);
            assertThat(updated.actorId()).isEqualTo(agentId);
        });
    }

    @Test
    void anAgentOnlyMentionedInACommentLeavesTheIssueWorkflowAlone() {
        UUID statusBefore = stored().statusId().value();

        reactions.taskStarted(workspace, issue.id(), agentId, true);
        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "My answer", true);

        assertThat(stored().statusId().value()).isEqualTo(statusBefore);
        assertThat(stored().attention()).isNull();
        assertThat(commentsOnIssue()).singleElement().satisfies(comment -> {
            assertThat(comment.body()).isEqualTo("My answer");
            assertThat(comment.authorId()).isEqualTo(agentId);
        });
        assertThat(published).filteredOn(IssueUpdated.class::isInstance).isEmpty();
    }

    @Test
    void aMentionedAgentThatFailsLeavesASystemCommentButDoesNotMarkTheIssueFailed() {
        reactions.taskFailed(UUID.randomUUID(), workspace, issue.id(), agentId, "agent_error", "boom", true);

        assertThat(stored().attention()).isNull();
        assertThat(commentsOnIssue()).singleElement().satisfies(comment -> assertThat(comment.body()).contains("boom"));
    }

    @Test
    void aMentionedAgentsResultDoesNotClearTheReviewFlagTheAssigneeSet() {
        reactions.taskStarted(workspace, issue.id(), agentId);
        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "Result");
        assertThat(stored().attention()).isEqualTo(Attention.REVIEW);

        reactions.taskStarted(workspace, issue.id(), UUID.randomUUID(), true);

        assertThat(stored().attention()).isEqualTo(Attention.REVIEW);
    }

    @Test
    void anIssueAlreadyInAnInProgressStatusStaysThere() {
        UUID review = codeReview();
        moveIssueTo(review);
        published.clear();

        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(stored().statusId().value()).isEqualTo(review);
        assertThat(published).isEmpty();
    }

    @Test
    void startingAgainChangesNothingAndPublishesNothing() {
        reactions.taskStarted(workspace, issue.id(), agentId);
        published.clear();

        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(published).isEmpty();
    }

    @Test
    void anIssueThatIsDoneGoesBackToInProgressWhenTheAgentWorksOnItAgain() {
        moveIssueTo(done());

        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(stored().statusId().value()).isEqualTo(inProgress());
    }

    @Test
    void theMovedIssueGoesToTheBottomOfItsColumn() {
        IssueView waiting = issueService.create(member, workspace, new CreateIssue(projects.defaultIn(workspace), "Already working", null, inProgress(), null, null));

        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(stored().position()).isGreaterThan(issues.find(workspace, new IssueId(waiting.id())).orElseThrow().position());
    }

    @Test
    void aNewRunSettlesTheAttentionOfThePreviousOne() {
        reactions.taskFailed(UUID.randomUUID(), workspace, issue.id(), agentId, "agent_error", "boom");
        assertThat(stored().attention()).isEqualTo(Attention.FAILED);

        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(stored().attention()).isNull();
    }

    @Test
    void aNewRunClearsTheAttentionOfAnIssueThatIsAlreadyInProgress() {
        reactions.taskStarted(workspace, issue.id(), agentId);
        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "Result");
        assertThat(stored().attention()).isEqualTo(Attention.REVIEW);
        published.clear();

        reactions.taskStarted(workspace, issue.id(), agentId);

        assertThat(stored().attention()).isNull();
        assertThat(published).filteredOn(IssueUpdated.class::isInstance).singleElement().satisfies(event ->
                assertThat(((IssueUpdated) event).changedFields()).containsExactly("attention"));
    }

    // ---- completed ---------------------------------------------------------------------------------------

    @Test
    void whenTheAgentCompletesItsResultBecomesACommentOfTheAgentAndTheIssueAsksForReview() {
        UUID eventId = UUID.randomUUID();

        reactions.taskStarted(workspace, issue.id(), agentId);
        reactions.taskCompleted(eventId, workspace, issue.id(), agentId, "  I fixed the login bug.\n\nSee the diff. ");

        assertThat(stored().attention()).isEqualTo(Attention.REVIEW);
        assertThat(stored().statusId().value()).as("the status is left alone").isEqualTo(inProgress());
        assertThat(commentsOnIssue()).singleElement().satisfies(comment -> {
            assertThat(comment.authorType()).isEqualTo(com.orchestragent.issue.domain.ActorType.AGENT);
            assertThat(comment.authorId()).isEqualTo(agentId);
            assertThat(comment.body()).isEqualTo("I fixed the login bug.\n\nSee the diff.");
            assertThat(comment.sourceEventId()).isEqualTo(eventId);
        });
        assertThat(published).filteredOn(CommentAdded.class::isInstance).singleElement().satisfies(event -> {
            CommentAdded added = (CommentAdded) event;
            assertThat(added.authorType()).isEqualTo(ActorType.AGENT);
            assertThat(added.changesRequested()).isFalse();
        });
    }

    @Test
    void handlingTheSameCompletionTwiceWritesOneComment() {
        UUID eventId = UUID.randomUUID();
        reactions.taskCompleted(eventId, workspace, issue.id(), agentId, "Result");

        reactions.taskCompleted(eventId, workspace, issue.id(), agentId, "Result");

        assertThat(commentsOnIssue()).hasSize(1);
        assertThat(stored().attention()).isEqualTo(Attention.REVIEW);
    }

    @Test
    void anIssueClosedWhileTheAgentWorkedIsNotFlaggedForReview() {
        moveIssueTo(done());

        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "Result");

        assertThat(stored().attention()).isNull();
        assertThat(stored().statusId().value()).isEqualTo(done());
        assertThat(commentsOnIssue()).as("the result is still written").hasSize(1);
    }

    @Test
    void aCompletionWithoutTextStillMakesACommentSoTheReviewHasSomethingToStartFrom() {
        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "   ");

        assertThat(commentsOnIssue()).singleElement().satisfies(comment -> assertThat(comment.body()).isEqualTo(AgentRunReactions.NO_RESULT));
    }

    @Test
    void aHugeResultIsCutToFitAComment() {
        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "x".repeat(Comment.MAX_BODY_LENGTH + 5000));

        assertThat(commentsOnIssue()).singleElement().satisfies(comment ->
                assertThat(comment.body()).hasSize(Comment.MAX_BODY_LENGTH).endsWith("(cut: too long)"));
    }

    @Test
    void aCommentOfAnAgentIsNotAReasonToStartMoreWork() {
        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), agentId, "Done");

        // The planner ignores comments of agents; here we only check that the event says so.
        assertThat(published).filteredOn(CommentAdded.class::isInstance).allSatisfy(event ->
                assertThat(((CommentAdded) event).authorType()).isNotEqualTo(ActorType.MEMBER));
    }

    // ---- failed ------------------------------------------------------------------------------------------

    @Test
    void whenTheAgentFailsASystemCommentSaysWhyAndTheIssueIsMarkedAsFailed() {
        UUID eventId = UUID.randomUUID();

        reactions.taskFailed(eventId, workspace, issue.id(), agentId, "timeout", "The tool did not answer for 30 minutes.");

        assertThat(stored().attention()).isEqualTo(Attention.FAILED);
        assertThat(stored().statusId().value()).as("the status is left alone").isEqualTo(todo());
        assertThat(commentsOnIssue()).singleElement().satisfies(comment -> {
            assertThat(comment.authorType()).isEqualTo(com.orchestragent.issue.domain.ActorType.SYSTEM);
            assertThat(comment.authorId()).isNull();
            assertThat(comment.body())
                    .startsWith("The agent could not finish this task: it ran out of time.")
                    .contains("The tool did not answer for 30 minutes.");
            assertThat(comment.sourceEventId()).isEqualTo(eventId);
        });
        assertThat(published).filteredOn(CommentAdded.class::isInstance).singleElement().satisfies(event ->
                assertThat(((CommentAdded) event).authorType()).isEqualTo(ActorType.SYSTEM));
    }

    @Test
    void handlingTheSameFailureTwiceWritesOneComment() {
        UUID eventId = UUID.randomUUID();
        reactions.taskFailed(eventId, workspace, issue.id(), agentId, "agent_error", "boom");

        reactions.taskFailed(eventId, workspace, issue.id(), agentId, "agent_error", "boom");

        assertThat(commentsOnIssue()).hasSize(1);
    }

    @Test
    void anIssueClosedWhileTheAgentWorkedIsNotMarkedAsFailed() {
        moveIssueTo(done());

        reactions.taskFailed(UUID.randomUUID(), workspace, issue.id(), agentId, "agent_error", "boom");

        assertThat(stored().attention()).isNull();
        assertThat(commentsOnIssue()).hasSize(1);
    }

    @Test
    void theFailureTextNamesTheReasonInPlainWords() {
        assertThat(AgentRunReactions.failureComment("runtime_offline", "")).isEqualTo("The agent could not finish this task: its computer went offline.");
        assertThat(AgentRunReactions.failureComment("agent_error", "It crashed")).isEqualTo("The agent could not finish this task: the agent reported an error.\n\nIt crashed");
        assertThat(AgentRunReactions.failureComment(null, null)).isEqualTo("The agent could not finish this task: the agent reported an error.");
        assertThat(AgentRunReactions.failureComment("disk_full", "")).isEqualTo("The agent could not finish this task: disk full.");
    }

    @Test
    void aHugeErrorIsCutToFitAComment() {
        String comment = AgentRunReactions.failureComment("agent_error", "e".repeat(20_000));

        assertThat(comment).hasSize(Comment.MAX_BODY_LENGTH).endsWith("(cut: too long)");
    }

    // ---- the issue is gone -------------------------------------------------------------------------------

    @Test
    void anIssueDeletedWhileTheAgentWasWorkingIsLeftAlone() {
        UUID gone = UUID.randomUUID();

        reactions.taskStarted(workspace, gone, agentId);
        reactions.taskCompleted(UUID.randomUUID(), workspace, gone, agentId, "Done");
        reactions.taskFailed(UUID.randomUUID(), workspace, gone, agentId, "agent_error", "boom");

        assertThat(comments.stored).isEmpty();
        assertThat(published).isEmpty();
    }

    @Test
    void anIssueOfAnotherWorkspaceIsNeverTouched() {
        reactions.taskStarted(UUID.randomUUID(), issue.id(), agentId);
        reactions.taskCompleted(UUID.randomUUID(), UUID.randomUUID(), issue.id(), agentId, "Done");

        assertThat(stored().statusId().value()).isEqualTo(todo());
        assertThat(stored().attention()).isNull();
        assertThat(comments.stored).isEmpty();
    }

    // ---- files the agent made ----------------------------------------------------------------------------

    private Attachment stagedBy(UUID task, String name) {
        Attachment file = Attachment.stagedForTask(
                workspace, new IssueId(issue.id()), agentId, task, name, 5, Fakes.clock().instant());
        attachments.save(file);
        return file;
    }

    @Test
    void theFilesATaskStagedBecomeAttachmentsOfItsResultComment() {
        UUID task = UUID.randomUUID();
        Attachment report = stagedBy(task, "report.md");
        Attachment data = stagedBy(task, "data.csv");
        Attachment ofAnotherTask = stagedBy(UUID.randomUUID(), "other.txt");

        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), task, agentId, "Here is my result", false);

        Comment result = commentsOnIssue().getFirst();
        assertThat(attachments.stored.get(report.id()).commentId()).isEqualTo(result.id());
        assertThat(attachments.stored.get(data.id()).commentId()).isEqualTo(result.id());
        assertThat(attachments.stored.get(report.id()).isStaged()).isFalse();
        assertThat(attachments.stored.get(ofAnotherTask.id()).isStaged()).as("another task's file waits").isTrue();
    }

    @Test
    void aMentionedAgentsResultCarriesItsFilesToo() {
        UUID task = UUID.randomUUID();
        Attachment file = stagedBy(task, "answer.md");

        reactions.taskCompleted(UUID.randomUUID(), workspace, issue.id(), task, agentId, "Answer", true);

        assertThat(attachments.stored.get(file.id()).commentId()).isEqualTo(commentsOnIssue().getFirst().id());
    }

    @Test
    void handlingTheSameCompletionTwiceWritesOneCommentWithItsFilesOnce() {
        UUID task = UUID.randomUUID();
        UUID event = UUID.randomUUID();
        Attachment file = stagedBy(task, "report.md");

        reactions.taskCompleted(event, workspace, issue.id(), task, agentId, "Result", false);
        reactions.taskCompleted(event, workspace, issue.id(), task, agentId, "Result", false);

        assertThat(commentsOnIssue()).hasSize(1);
        assertThat(attachments.stored.get(file.id()).commentId()).isEqualTo(commentsOnIssue().getFirst().id());
    }

    @Test
    void aFailedTaskDoesNotAttachItsFiles() {
        UUID task = UUID.randomUUID();
        Attachment file = stagedBy(task, "half-done.md");

        reactions.taskFailed(UUID.randomUUID(), workspace, issue.id(), agentId, "agent_error", "boom");

        assertThat(attachments.stored.get(file.id()).isStaged()).isTrue();
    }
}
