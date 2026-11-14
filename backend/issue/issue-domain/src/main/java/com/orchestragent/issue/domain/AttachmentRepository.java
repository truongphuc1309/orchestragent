package com.orchestragent.issue.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AttachmentRepository {

    /** Inserts the attachment, or updates it (a staged file taken by a comment). */
    void save(Attachment attachment);

    /** Any attachment of the issue, staged or not. */
    Optional<Attachment> find(UUID workspaceId, IssueId issueId, AttachmentId id);

    /** The files people can see: those of the issue itself and those of comments, oldest first. Staged ones are left out. */
    List<Attachment> findAttached(UUID workspaceId, IssueId issueId);

    /** The staged attachments of the issue with these IDs (those that exist and are still staged). */
    List<Attachment> findStagedByIds(UUID workspaceId, IssueId issueId, Collection<AttachmentId> ids);

    /** The files an agent task staged, oldest first. */
    List<Attachment> findStagedByTask(UUID taskId);

    /** All attachments of the issue, staged ones too: the limit per issue counts them all. */
    int countByIssue(UUID workspaceId, IssueId issueId);

    int countStagedByTask(UUID taskId);

    void delete(AttachmentId id);

    /** Deletes the staged attachments created before the cutoff and returns them, so their files can go too. */
    List<Attachment> deleteStagedCreatedBefore(Instant cutoff);
}
