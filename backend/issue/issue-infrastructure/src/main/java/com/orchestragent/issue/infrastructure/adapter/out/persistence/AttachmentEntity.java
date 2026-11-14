package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "issue", name = "attachments")
class AttachmentEntity {

    @Id
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "issue_id", nullable = false)
    private UUID issueId;

    @Column(name = "comment_id")
    private UUID commentId;

    /** Lower-case: member or agent. */
    @Column(name = "uploader_type", nullable = false)
    private String uploaderType;

    @Column(name = "uploader_id", nullable = false)
    private UUID uploaderId;

    @Column(name = "task_id")
    private UUID taskId;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(nullable = false)
    private boolean staged;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AttachmentEntity() {
    }

    AttachmentEntity(
            UUID id,
            UUID workspaceId,
            UUID issueId,
            UUID commentId,
            String uploaderType,
            UUID uploaderId,
            UUID taskId,
            String fileName,
            long sizeBytes,
            boolean staged,
            Instant createdAt) {
        this.id = id;
        this.workspaceId = workspaceId;
        this.issueId = issueId;
        this.commentId = commentId;
        this.uploaderType = uploaderType;
        this.uploaderId = uploaderId;
        this.taskId = taskId;
        this.fileName = fileName;
        this.sizeBytes = sizeBytes;
        this.staged = staged;
        this.createdAt = createdAt;
    }

    UUID getId() {
        return id;
    }

    UUID getWorkspaceId() {
        return workspaceId;
    }

    UUID getIssueId() {
        return issueId;
    }

    UUID getCommentId() {
        return commentId;
    }

    String getUploaderType() {
        return uploaderType;
    }

    UUID getUploaderId() {
        return uploaderId;
    }

    UUID getTaskId() {
        return taskId;
    }

    String getFileName() {
        return fileName;
    }

    long getSizeBytes() {
        return sizeBytes;
    }

    boolean isStaged() {
        return staged;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
