package com.orchestragent.issue.application;

import com.orchestragent.issue.application.ActorNames.Lookup;
import com.orchestragent.issue.application.Views.AttachmentView;
import com.orchestragent.issue.application.Views.CommentView;
import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.CommentRepository;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Comments on issues. Members of the workspace read and write them; the check is the same as for issues. */
@Service
public class CommentService {

    private final CommentRepository comments;
    private final IssueRepository issues;
    private final WorkspaceAccess access;
    private final ActorNames names;
    private final IssueEvents events;
    private final Clock clock;
    private final AttachmentRepository attachments;
    private final AttachmentLinker linker;
    private final AttachmentViews attachmentViews;

    CommentService(
            CommentRepository comments,
            IssueRepository issues,
            WorkspaceAccess access,
            ActorNames names,
            IssueEvents events,
            Clock clock,
            AttachmentRepository attachments,
            AttachmentLinker linker,
            AttachmentViews attachmentViews) {
        this.comments = comments;
        this.issues = issues;
        this.access = access;
        this.names = names;
        this.events = events;
        this.clock = clock;
        this.attachments = attachments;
        this.linker = linker;
        this.attachmentViews = attachmentViews;
    }

    @Transactional
    public CommentView add(UUID userId, UUID workspaceId, UUID issueId, String body) {
        return add(userId, workspaceId, issueId, body, List.of());
    }

    /**
     * Writes a comment that carries the given staged files (the person's own uploads, see
     * {@link AttachmentService#stageForComment}). The files belong to the comment in the same transaction, so an
     * agent that the comment starts finds them when it claims its task.
     */
    @Transactional
    public CommentView add(UUID userId, UUID workspaceId, UUID issueId, String body, List<UUID> attachmentIds) {
        access.requireMember(workspaceId, userId);
        IssueId id = requireIssue(workspaceId, issueId);

        Comment comment = Comment.write(workspaceId, id, ActorType.MEMBER, userId, body, clock.instant());
        List<Attachment> claimed = linker.claim(userId, workspaceId, id, attachmentIds);
        comments.save(comment);
        linker.attach(claimed, comment);
        events.commentAdded(comment);
        return toView(
                comment,
                names.resolve(workspaceId, List.of(Actor.member(userId))),
                attachmentViews.of(workspaceId, claimed));
    }

    /** Oldest first. */
    @Transactional(readOnly = true)
    public List<CommentView> list(UUID userId, UUID workspaceId, UUID issueId) {
        access.requireMember(workspaceId, userId);
        IssueId id = requireIssue(workspaceId, issueId);

        List<Comment> found = comments.findByIssue(workspaceId, id);
        List<Actor> authors = new ArrayList<>();
        for (Comment comment : found) {
            if (comment.authorId() != null) {
                authors.add(new Actor(comment.authorType(), comment.authorId()));
            }
        }
        Lookup lookup = names.resolve(workspaceId, authors);

        Map<UUID, List<Attachment>> byComment = new HashMap<>();
        for (Attachment attachment : attachments.findAttached(workspaceId, id)) {
            if (attachment.commentId() != null) {
                byComment.computeIfAbsent(attachment.commentId().value(), key -> new ArrayList<>()).add(attachment);
            }
        }
        Map<UUID, AttachmentView> viewById = new HashMap<>();
        attachmentViews
                .of(workspaceId, byComment.values().stream().flatMap(List::stream).toList())
                .forEach(view -> viewById.put(view.id(), view));
        return found.stream()
                .map(comment -> toView(
                        comment,
                        lookup,
                        byComment.getOrDefault(comment.id().value(), List.of()).stream()
                                .map(a -> viewById.get(a.id().value()))
                                .toList()))
                .toList();
    }

    private IssueId requireIssue(UUID workspaceId, UUID issueId) {
        IssueId id = new IssueId(issueId);
        issues.find(workspaceId, id).orElseThrow(IssueService::notFound);
        return id;
    }

    private static CommentView toView(Comment comment, Lookup lookup, List<AttachmentView> files) {
        return new CommentView(
                comment.id().value(),
                comment.issueId().value(),
                lookup.author(comment.authorType(), comment.authorId()),
                comment.body(),
                comment.createdAt(),
                files);
    }
}
