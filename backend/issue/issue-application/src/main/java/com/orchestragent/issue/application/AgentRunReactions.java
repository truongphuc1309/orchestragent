package com.orchestragent.issue.application;

import com.orchestragent.issue.contract.ActorType;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.CommentRepository;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Positions;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the issue does when an agent's work changes state:
 *
 * <ul>
 *   <li>a task starts: the issue moves to the first status of the "in progress" category (it stays where it is
 *       when it already is in one) and nothing needs a person's attention any more;
 *   <li>a task completes: the agent's result becomes a comment of the agent and the issue asks for review, where
 *       a person decides (see {@link ReviewService});
 *   <li>a task fails: a system comment says why and the issue is marked as failed.
 * </ul>
 *
 * Completing or failing leaves the status alone, and an issue that is already in the "done" category is not
 * flagged: someone closed it while the agent worked. The agent context announces these events at least once,
 * so each method is safe to run twice: a comment remembers the event it came from, and setting the attention
 * it already has does nothing.
 */
@Service
public class AgentRunReactions {

    /** Said when the agent finished without writing anything: the comment must still exist, as the review starts from it. */
    static final String NO_RESULT = "The agent finished without a written result.";

    private static final String CUT = "\n\n… (cut: too long)";

    private final IssueRepository issues;
    private final CommentRepository comments;
    private final Workflow workflow;
    private final IssueEvents events;
    private final Clock clock;
    private final AttachmentLinker attachmentLinker;

    AgentRunReactions(
            IssueRepository issues,
            CommentRepository comments,
            Workflow workflow,
            IssueEvents events,
            Clock clock,
            AttachmentLinker attachmentLinker) {
        this.issues = issues;
        this.comments = comments;
        this.workflow = workflow;
        this.events = events;
        this.clock = clock;
        this.attachmentLinker = attachmentLinker;
    }

    @Transactional
    public void taskStarted(UUID workspaceId, UUID issueId, UUID agentId) {
        taskStarted(workspaceId, issueId, agentId, false);
    }

    /** {@code mentioned}: the agent was called in a comment and is not the issue's assignee, so the issue stays as it is. */
    @Transactional
    public void taskStarted(UUID workspaceId, UUID issueId, UUID agentId, boolean mentioned) {
        if (mentioned) {
            return;
        }
        find(workspaceId, issueId).ifPresent(issue -> start(issue, agentId));
    }

    @Transactional
    public void taskCompleted(UUID eventId, UUID workspaceId, UUID issueId, UUID agentId, String output) {
        taskCompleted(eventId, workspaceId, issueId, agentId, output, false);
    }

    @Transactional
    public void taskCompleted(
            UUID eventId, UUID workspaceId, UUID issueId, UUID agentId, String output, boolean mentioned) {
        taskCompleted(eventId, workspaceId, issueId, null, agentId, output, mentioned);
    }

    /**
     * A mentioned agent's result is a comment like any other, but it does not put the issue in review. The files
     * the task staged ({@code taskId}) become attachments of the result comment.
     */
    @Transactional
    public void taskCompleted(
            UUID eventId,
            UUID workspaceId,
            UUID issueId,
            UUID taskId,
            UUID agentId,
            String output,
            boolean mentioned) {
        find(workspaceId, issueId).ifPresent(issue -> {
            writeOnce(eventId, issue, ActorType.AGENT, agentId, resultComment(output))
                    .ifPresent(comment -> attachmentLinker.attachTaskResult(taskId, comment));
            if (!mentioned) {
                attend(issue, Attention.REVIEW, agentId);
            }
        });
    }

    @Transactional
    public void taskFailed(
            UUID eventId, UUID workspaceId, UUID issueId, UUID agentId, String failureReason, String error) {
        taskFailed(eventId, workspaceId, issueId, agentId, failureReason, error, false);
    }

    /** A mentioned agent that fails leaves a system comment, but does not mark the issue as failed. */
    @Transactional
    public void taskFailed(
            UUID eventId,
            UUID workspaceId,
            UUID issueId,
            UUID agentId,
            String failureReason,
            String error,
            boolean mentioned) {
        find(workspaceId, issueId).ifPresent(issue -> {
            writeOnce(eventId, issue, ActorType.SYSTEM, null, failureComment(failureReason, error));
            if (!mentioned) {
                attend(issue, Attention.FAILED, agentId);
            }
        });
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private Optional<Issue> find(UUID workspaceId, UUID issueId) {
        // The issue may have been deleted while the agent was working: then there is nothing to update.
        return issues.find(workspaceId, new IssueId(issueId));
    }

    /** The comment written, or empty when this event already wrote it. */
    private Optional<Comment> writeOnce(UUID eventId, Issue issue, ActorType type, UUID authorId, String body) {
        if (comments.existsBySourceEvent(eventId)) {
            return Optional.empty();
        }
        Comment comment = Comment.writeFor(
                eventId,
                issue.workspaceId(),
                issue.id(),
                com.orchestragent.issue.domain.ActorType.valueOf(type.name()),
                authorId,
                body,
                clock.instant());
        comments.save(comment);
        events.commentAdded(comment);
        return Optional.of(comment);
    }

    /** Moves the issue into "in progress" unless it already is in a status of that category. */
    private void start(Issue issue, UUID agentId) {
        Status current = workflow.require(issue.workspaceId(), issue.statusId().value());
        Instant now = clock.instant();
        if (current.category() == StatusCategory.IN_PROGRESS) {
            if (issue.attend(null, now)) {
                issues.save(issue);
                events.updated(issue, Set.of("attention"), ActorType.AGENT, agentId);
            }
            return;
        }
        Status target = workflow.first(issue.workspaceId(), StatusCategory.IN_PROGRESS);
        OptionalDouble max = issues.maxPosition(issue.workspaceId(), target.id());
        issue.moveTo(target.id(), Positions.append(max.isPresent() ? max.getAsDouble() : null), now);
        issues.save(issue);
        events.updated(issue, Set.of("status", "position", "attention"), ActorType.AGENT, agentId);
    }

    /** Asks a person to look at the issue, unless it is already closed. Does nothing when it already asks. */
    private void attend(Issue issue, Attention attention, UUID agentId) {
        Status current = workflow.require(issue.workspaceId(), issue.statusId().value());
        if (current.category().isClosed() || !issue.attend(attention, clock.instant())) {
            return;
        }
        issues.save(issue);
        events.updated(issue, Set.of("attention"), ActorType.AGENT, agentId);
    }

    static String resultComment(String output) {
        String text = output == null ? "" : output.strip();
        if (text.isEmpty()) {
            return NO_RESULT;
        }
        return text.length() <= Comment.MAX_BODY_LENGTH
                ? text
                : text.substring(0, Comment.MAX_BODY_LENGTH - CUT.length()) + CUT;
    }

    static String failureComment(String failureReason, String error) {
        String reason =
                switch (failureReason == null ? "" : failureReason) {
                    case "runtime_offline" -> "its computer went offline";
                    case "timeout" -> "it ran out of time";
                    case "agent_error", "" -> "the agent reported an error";
                    default -> failureReason.replace('_', ' ').toLowerCase(Locale.ROOT);
                };
        String text = "The agent could not finish this task: " + reason + ".";
        String detail = error == null ? "" : error.strip();
        if (detail.isEmpty()) {
            return text;
        }
        String combined = text + "\n\n" + detail;
        return combined.length() <= Comment.MAX_BODY_LENGTH
                ? combined
                : combined.substring(0, Comment.MAX_BODY_LENGTH - CUT.length()) + CUT;
    }
}
