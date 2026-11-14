package com.orchestragent.issue.domain;

import com.orchestragent.shared.error.ValidationException;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * A file on an issue: uploaded to the issue itself ("issue-level") or carried by a comment. The file's bytes live in
 * object storage; this holds what people see about it.
 *
 * <p>An upload that is not attached to anything yet is <em>staged</em>: a person stages files while writing a comment
 * and the comment then takes them, and a daemon stages the files an agent made and the agent's result comment takes
 * them (then {@link #taskId()} says which task). A staged file belongs to its uploader alone, and one that nobody
 * takes is deleted after {@link #STAGED_LIFETIME}.
 *
 * <p>The file name is only a label. It is cleaned here (no path, no control or direction-changing characters), but
 * nothing may use it as a path: object keys are built from IDs, and the daemon makes its own safe file name. The
 * content type is not stored at all: a file is never served as anything but a download.
 */
public final class Attachment {

    public static final long MAX_BYTES = 10L * 1024 * 1024;
    public static final int MAX_NAME_LENGTH = 255;
    public static final int MAX_PER_COMMENT = 10;
    public static final int MAX_PER_ISSUE = 100;
    public static final int MAX_PER_TASK = 10;
    public static final Duration STAGED_LIFETIME = Duration.ofHours(24);

    private final AttachmentId id;
    private final UUID workspaceId;
    private final IssueId issueId;
    private CommentId commentId;
    private final Actor uploader;
    private final UUID taskId;
    private final String fileName;
    private final long sizeBytes;
    private boolean staged;
    private final Instant createdAt;

    public Attachment(
            AttachmentId id,
            UUID workspaceId,
            IssueId issueId,
            CommentId commentId,
            Actor uploader,
            UUID taskId,
            String fileName,
            long sizeBytes,
            boolean staged,
            Instant createdAt) {
        this.id = Objects.requireNonNull(id, "id");
        this.workspaceId = Objects.requireNonNull(workspaceId, "workspaceId");
        this.issueId = Objects.requireNonNull(issueId, "issueId");
        if (staged && commentId != null) {
            throw new IllegalArgumentException("A staged attachment belongs to no comment yet");
        }
        this.commentId = commentId;
        this.uploader = Objects.requireNonNull(uploader, "uploader");
        if (taskId != null && uploader.type() != ActorType.AGENT) {
            throw new IllegalArgumentException("Only an agent's upload has a task");
        }
        this.taskId = taskId;
        this.fileName = Objects.requireNonNull(fileName, "fileName");
        this.sizeBytes = sizeBytes;
        this.staged = staged;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt");
    }

    /** A file uploaded to the issue itself. */
    public static Attachment forIssue(
            UUID workspaceId, IssueId issueId, Actor uploader, String rawName, long size, Instant now) {
        return new Attachment(
                AttachmentId.generate(), workspaceId, issueId, null, uploader, null, validName(rawName), validSize(size),
                false, now);
    }

    /** A person's file waiting for the comment that will carry it. */
    public static Attachment stagedForComment(
            UUID workspaceId, IssueId issueId, UUID userId, String rawName, long size, Instant now) {
        return new Attachment(
                AttachmentId.generate(), workspaceId, issueId, null, Actor.member(userId), null, validName(rawName),
                validSize(size), true, now);
    }

    /** A file an agent made during a task, waiting for the agent's result comment. */
    public static Attachment stagedForTask(
            UUID workspaceId, IssueId issueId, UUID agentId, UUID taskId, String rawName, long size, Instant now) {
        return new Attachment(
                AttachmentId.generate(), workspaceId, issueId, null, Actor.agent(agentId),
                Objects.requireNonNull(taskId, "taskId"), validName(rawName), validSize(size), true, now);
    }

    /** The comment takes the file; it is no longer staged. */
    public void attachTo(CommentId comment) {
        if (!staged) {
            throw new IllegalStateException("Only a staged attachment can be attached to a comment");
        }
        this.commentId = Objects.requireNonNull(comment, "comment");
        this.staged = false;
    }

    /** True when a staged file was not taken in time and should go. */
    public boolean isExpired(Instant now) {
        return staged && createdAt.plus(STAGED_LIFETIME).isBefore(now);
    }

    /**
     * The name people see: only the last part of a path, without control characters or the characters that make
     * text run backwards (they can make a name ending in "png.exe" look like it ends in "exe.png"), 1 to 255
     * characters.
     */
    public static String validName(String rawName) {
        String name = rawName == null ? "" : rawName;
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        StringBuilder clean = new StringBuilder();
        for (char c : name.substring(slash + 1).toCharArray()) {
            if (!Character.isISOControl(c) && !isDirectionControl(c)) {
                clean.append(c);
            }
        }
        String result = clean.toString().strip();
        if (result.isEmpty() || result.equals(".") || result.equals("..") || result.length() > MAX_NAME_LENGTH) {
            throw new ValidationException(
                    "attachment.invalid_name", "A file name must be 1 to " + MAX_NAME_LENGTH + " characters");
        }
        return result;
    }

    /** Embeddings, overrides, isolates and marks that change the direction of text. */
    private static boolean isDirectionControl(char c) {
        return (c >= 0x202A && c <= 0x202E) || (c >= 0x2066 && c <= 0x2069) || c == 0x200E || c == 0x200F
                || c == 0x061C;
    }

    public static long validSize(long size) {
        if (size <= 0) {
            throw new ValidationException("attachment.empty", "The file is empty");
        }
        if (size > MAX_BYTES) {
            throw new ValidationException("attachment.too_large", "A file must be at most 10 MB");
        }
        return size;
    }

    public AttachmentId id() {
        return id;
    }

    public UUID workspaceId() {
        return workspaceId;
    }

    public IssueId issueId() {
        return issueId;
    }

    /** The comment carrying the file, or null for a file of the issue itself or a staged one. */
    public CommentId commentId() {
        return commentId;
    }

    public Actor uploader() {
        return uploader;
    }

    /** The agent task that made the file, or null. */
    public UUID taskId() {
        return taskId;
    }

    public String fileName() {
        return fileName;
    }

    public long sizeBytes() {
        return sizeBytes;
    }

    public boolean isStaged() {
        return staged;
    }

    public Instant createdAt() {
        return createdAt;
    }
}
