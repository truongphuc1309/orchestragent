package com.orchestragent.issue.application;

import com.orchestragent.issue.application.Views.IssueView;
import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.CommentRepository;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Positions;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import java.time.Clock;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The review gate: when an agent finishes, the issue asks for review ({@link Attention#REVIEW}) and a person
 * decides. They approve it (the issue moves to the first status of the "done" category) or send it back with a
 * comment saying what to change (the issue moves to the first "to do" status, the comment is added, and the
 * agent is asked to rework it). An agent can never mark its own work as done.
 *
 * <p>Any member of the workspace may review. Both calls need the issue to await review, so a stale screen
 * (someone else already decided) gets a conflict, not a second decision.
 */
@Service
public class ReviewService {

    private final IssueRepository issues;
    private final CommentRepository comments;
    private final WorkspaceAccess access;
    private final IssueService issueService;
    private final Workflow workflow;
    private final IssueEvents events;
    private final Clock clock;

    ReviewService(
            IssueRepository issues,
            CommentRepository comments,
            WorkspaceAccess access,
            IssueService issueService,
            Workflow workflow,
            IssueEvents events,
            Clock clock) {
        this.issues = issues;
        this.comments = comments;
        this.access = access;
        this.issueService = issueService;
        this.workflow = workflow;
        this.events = events;
        this.clock = clock;
    }

    /** Awaiting review → the first "done" status. */
    @Transactional
    public IssueView approve(UUID userId, UUID workspaceId, UUID issueId) {
        access.requireMember(workspaceId, userId);
        Issue issue = awaitingReview(workspaceId, issueId);

        move(issue, workflow.first(workspaceId, StatusCategory.DONE));
        issues.save(issue);
        events.updated(issue, Set.of("status", "position"), userId);
        return issueService.get(userId, workspaceId, issueId);
    }

    /**
     * Awaiting review → the first "to do" status, with the reviewer's comment (which the agent reads when it
     * works on the issue again). The comment is required: sending work back without saying why helps nobody.
     */
    @Transactional
    public IssueView requestChanges(UUID userId, UUID workspaceId, UUID issueId, String commentText) {
        access.requireMember(workspaceId, userId);
        Issue issue = awaitingReview(workspaceId, issueId);
        Comment comment = Comment.write(
                workspaceId, issue.id(), ActorType.MEMBER, userId, commentText, clock.instant());

        comments.save(comment);
        move(issue, workflow.first(workspaceId, StatusCategory.TODO));
        issues.save(issue);
        events.updated(issue, Set.of("status", "position"), userId);
        events.commentAdded(comment, true);
        return issueService.get(userId, workspaceId, issueId);
    }

    private Issue awaitingReview(UUID workspaceId, UUID issueId) {
        Issue issue = issues.find(workspaceId, new IssueId(issueId)).orElseThrow(IssueService::notFound);
        if (issue.attention() != Attention.REVIEW) {
            throw new ConflictException(
                    "issue.not_in_review", "Only an issue that awaits review can be approved or sent back");
        }
        return issue;
    }

    private void move(Issue issue, Status status) {
        Instant now = clock.instant();
        var max = issues.maxPosition(issue.workspaceId(), status.id());
        issue.moveTo(status.id(), Positions.append(max.isPresent() ? max.getAsDouble() : null), now);
        // The decision settles the review even when the issue already sits in the target status.
        issue.attend(null, now);
    }
}
