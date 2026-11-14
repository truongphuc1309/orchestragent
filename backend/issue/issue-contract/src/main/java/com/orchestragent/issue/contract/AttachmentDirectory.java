package com.orchestragent.issue.contract;

import java.io.InputStream;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Access to the files of issues for other contexts: the agent context hands them to a daemon and takes the files an
 * agent made. It never leaks a file of another issue or workspace. Becomes an HTTP client if the issue context is
 * split out.
 */
public interface AttachmentDirectory {

    /**
     * The files people can see on the issue (its own and its comments'), oldest first. Staged files are left out.
     * Empty when the issue does not exist in the workspace.
     */
    List<AttachmentDetails> list(UUID workspaceId, UUID issueId);

    /**
     * The content of a visible (not staged) attachment of this issue, or empty when there is no such file. The
     * caller must close the content.
     */
    Optional<AttachmentContent> open(UUID workspaceId, UUID issueId, UUID attachmentId);

    /**
     * Stores a file an agent made while working on the task. It stays invisible until the agent's result comment
     * takes it, which happens when the task completes. At most 10 files per task.
     *
     * @param size the exact number of bytes in {@code content}
     * @throws com.orchestragent.shared.error.NotFoundException when the issue does not exist in the workspace
     * @throws com.orchestragent.shared.error.ValidationException for an empty or too large file, a bad name, or too
     *         many files
     */
    AttachmentDetails stageForTask(
            UUID workspaceId, UUID issueId, UUID agentId, UUID taskId, String fileName, long size, InputStream content);
}
