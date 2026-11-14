package com.orchestragent.issue.application;

import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.shared.error.ValidationException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Hands staged files to the comment that carries them: a person's comment or an agent's result. */
@Component
class AttachmentLinker {

    private final AttachmentRepository attachments;

    AttachmentLinker(AttachmentRepository attachments) {
        this.attachments = attachments;
    }

    /**
     * The staged files a person wants to send with a comment, after checking that each is the person's own upload
     * for this issue and still waiting. Nothing is changed yet, so a bad request leaves everything as it was.
     */
    List<Attachment> claim(UUID userId, UUID workspaceId, IssueId issueId, List<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Set<UUID> distinct = new HashSet<>(ids);
        if (distinct.size() != ids.size()) {
            throw invalid();
        }
        if (ids.size() > Attachment.MAX_PER_COMMENT) {
            throw AttachmentFiles.tooMany("A comment can carry at most " + Attachment.MAX_PER_COMMENT + " files");
        }
        List<Attachment> found = attachments.findStagedByIds(
                workspaceId, issueId, ids.stream().map(AttachmentId::new).toList());
        Actor uploader = Actor.member(userId);
        boolean allTheirs = found.stream().allMatch(a -> a.uploader().equals(uploader) && a.taskId() == null);
        if (found.size() != ids.size() || !allTheirs) {
            throw invalid();
        }
        return found;
    }

    /** The comment takes the files {@link #claim} returned. */
    void attach(List<Attachment> claimed, Comment comment) {
        for (Attachment attachment : claimed) {
            attachment.attachTo(comment.id());
            attachments.save(attachment);
        }
    }

    /** The agent's result comment takes every file its task staged. */
    void attachTaskResult(UUID taskId, Comment comment) {
        if (taskId == null) {
            return;
        }
        for (Attachment attachment : attachments.findStagedByTask(taskId)) {
            if (attachment.issueId().equals(comment.issueId()) && attachment.workspaceId().equals(comment.workspaceId())) {
                attachment.attachTo(comment.id());
                attachments.save(attachment);
            }
        }
    }

    private static ValidationException invalid() {
        return new ValidationException(
                "attachment.invalid_ids", "Some attachments are unknown, not yours, or already used");
    }
}
