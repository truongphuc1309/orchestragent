package com.orchestragent.issue.application;

import com.orchestragent.issue.contract.AttachmentContent;
import com.orchestragent.issue.contract.AttachmentDetails;
import com.orchestragent.issue.contract.AttachmentDirectory;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueRepository;
import java.io.InputStream;
import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The issue context's answer to the agent context about files. It never leaks a file of another issue or workspace. */
@Service
class AttachmentDirectoryService implements AttachmentDirectory {

    private final AttachmentRepository attachments;
    private final AttachmentFiles files;
    private final IssueRepository issues;
    private final Clock clock;

    AttachmentDirectoryService(
            AttachmentRepository attachments, AttachmentFiles files, IssueRepository issues, Clock clock) {
        this.attachments = attachments;
        this.files = files;
        this.issues = issues;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttachmentDetails> list(UUID workspaceId, UUID issueId) {
        if (issues.find(workspaceId, new IssueId(issueId)).isEmpty()) {
            return List.of();
        }
        return attachments.findAttached(workspaceId, new IssueId(issueId)).stream()
                .map(AttachmentDirectoryService::details)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AttachmentContent> open(UUID workspaceId, UUID issueId, UUID attachmentId) {
        if (issues.find(workspaceId, new IssueId(issueId)).isEmpty()) {
            return Optional.empty();
        }
        return attachments
                .find(workspaceId, new IssueId(issueId), new AttachmentId(attachmentId))
                .filter(a -> !a.isStaged())
                .map(a -> new AttachmentContent(a.fileName(), a.sizeBytes(), files.open(a)));
    }

    @Override
    @Transactional
    public AttachmentDetails stageForTask(
            UUID workspaceId, UUID issueId, UUID agentId, UUID taskId, String fileName, long size, InputStream content) {
        Issue issue = issues.find(workspaceId, new IssueId(issueId)).orElseThrow(IssueService::notFound);
        if (attachments.countStagedByTask(taskId) >= Attachment.MAX_PER_TASK) {
            throw AttachmentFiles.tooMany("A task can attach at most " + Attachment.MAX_PER_TASK + " files");
        }
        Attachment attachment =
                Attachment.stagedForTask(workspaceId, issue.id(), agentId, taskId, fileName, size, clock.instant());
        files.save(attachment, content);
        return details(attachment);
    }

    private static AttachmentDetails details(Attachment attachment) {
        return new AttachmentDetails(
                attachment.id().value(),
                attachment.commentId() == null ? null : attachment.commentId().value(),
                attachment.fileName(),
                attachment.sizeBytes());
    }
}
