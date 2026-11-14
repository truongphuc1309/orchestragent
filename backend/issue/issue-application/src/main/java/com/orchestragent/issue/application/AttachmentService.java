package com.orchestragent.issue.application;

import com.orchestragent.issue.application.Views.AttachmentView;
import com.orchestragent.issue.application.port.AttachmentStorage;
import com.orchestragent.issue.contract.AttachmentContent;
import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.io.InputStream;
import java.time.Clock;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Files on issues and comments, for people. Members of the workspace upload, list and download them (anyone else
 * gets "not found", as with every workspace resource). A file is uploaded to the issue itself, or staged for the
 * comment someone is writing ({@link CommentService} then takes it). Only the uploader, an admin or an owner
 * deletes a file; a staged file is seen and deleted by its uploader alone.
 */
@Service
public class AttachmentService {

    private final AttachmentRepository attachments;
    private final AttachmentFiles files;
    private final AttachmentStorage storage;
    private final AttachmentViews views;
    private final IssueRepository issues;
    private final WorkspaceAccess access;
    private final IssueEvents events;
    private final Clock clock;

    AttachmentService(
            AttachmentRepository attachments,
            AttachmentFiles files,
            AttachmentStorage storage,
            AttachmentViews views,
            IssueRepository issues,
            WorkspaceAccess access,
            IssueEvents events,
            Clock clock) {
        this.attachments = attachments;
        this.files = files;
        this.storage = storage;
        this.views = views;
        this.issues = issues;
        this.access = access;
        this.events = events;
        this.clock = clock;
    }

    /** Uploads a file to the issue itself. {@code size} is the exact number of bytes in {@code content}. */
    @Transactional
    public AttachmentView addToIssue(
            UUID userId, UUID workspaceId, UUID issueId, String fileName, long size, InputStream content) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        Attachment attachment = Attachment.forIssue(
                workspaceId, issue.id(), Actor.member(userId), fileName, size, clock.instant());
        files.save(attachment, content);
        events.updated(issue, Set.of("attachments"), userId);
        return view(attachment);
    }

    /** Uploads a file for a comment that is not written yet. Nobody but the uploader sees it until then. */
    @Transactional
    public AttachmentView stageForComment(
            UUID userId, UUID workspaceId, UUID issueId, String fileName, long size, InputStream content) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        Attachment attachment =
                Attachment.stagedForComment(workspaceId, issue.id(), userId, fileName, size, clock.instant());
        files.save(attachment, content);
        return view(attachment);
    }

    /** The files of the issue itself, oldest first. Files of comments come with their comments. */
    @Transactional(readOnly = true)
    public List<AttachmentView> list(UUID userId, UUID workspaceId, UUID issueId) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        List<Attachment> own = attachments.findAttached(workspaceId, issue.id()).stream()
                .filter(a -> a.commentId() == null)
                .toList();
        return views.of(workspaceId, own);
    }

    /** The bytes of a file of the issue or of one of its comments. The caller closes the content. */
    @Transactional(readOnly = true)
    public AttachmentContent open(UUID userId, UUID workspaceId, UUID issueId, UUID attachmentId) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        Attachment attachment = attachments
                .find(workspaceId, issue.id(), new AttachmentId(attachmentId))
                .filter(a -> !a.isStaged())
                .orElseThrow(AttachmentFiles::notFound);
        return new AttachmentContent(attachment.fileName(), attachment.sizeBytes(), files.open(attachment));
    }

    @Transactional
    public void delete(UUID userId, UUID workspaceId, UUID issueId, UUID attachmentId) {
        WorkspaceRole role = access.requireRole(workspaceId, userId, WorkspaceRole.MEMBER);
        Issue issue = load(workspaceId, issueId);
        Attachment attachment = attachments
                .find(workspaceId, issue.id(), new AttachmentId(attachmentId))
                .orElseThrow(AttachmentFiles::notFound);
        boolean uploader = attachment.uploader().equals(Actor.member(userId));
        if (attachment.isStaged()) {
            if (!uploader) {
                throw AttachmentFiles.notFound();
            }
        } else if (!uploader && !role.atLeast(WorkspaceRole.ADMIN)) {
            throw new ForbiddenException(
                    "attachment.delete_forbidden", "Only the uploader, an admin or an owner can delete this file");
        }
        attachments.delete(attachment.id());
        files.discard(attachment);
        if (!attachment.isStaged()) {
            events.updated(issue, Set.of("attachments"), userId);
        }
    }

    /** Removes the files of an issue that was deleted. Throws when the store fails, so the caller can try again. */
    public void issueDeleted(UUID issueId) {
        storage.discardAll(new IssueId(issueId));
    }

    /** Deletes staged files nobody took within a day. Returns how many went. */
    @Transactional
    public int deleteExpiredStaged() {
        List<Attachment> expired =
                attachments.deleteStagedCreatedBefore(clock.instant().minus(Attachment.STAGED_LIFETIME));
        expired.forEach(files::discard);
        return expired.size();
    }

    private Issue load(UUID workspaceId, UUID issueId) {
        return issues.find(workspaceId, new IssueId(issueId)).orElseThrow(IssueService::notFound);
    }

    private AttachmentView view(Attachment attachment) {
        return views.of(attachment.workspaceId(), List.of(attachment)).getFirst();
    }
}
