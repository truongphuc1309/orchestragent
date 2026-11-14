package com.orchestragent.issue.application;

import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.Priority;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Read models returned by the use cases. */
public final class Views {

    private Views() {
    }

    /**
     * A member, an agent or the system, with a display name. {@code id} is null for the system. The name is
     * a placeholder such as "Unknown user" when the account can no longer be found. {@code avatarUrl} is the
     * picture of a member who has one, null otherwise (agents and the system never have one).
     */
    public record ActorView(ActorType type, UUID id, String name, String avatarUrl) {
    }

    /** The status of an issue, as much of it as a card or a row needs. */
    public record StatusRef(UUID id, String name, StatusColor color, StatusCategory category) {
    }

    /** A status of the workspace's board; {@code issueCount} is how many issues are in it. */
    public record StatusView(
            UUID id, String name, StatusColor color, StatusCategory category, int position, long issueCount) {
    }

    /** {@code key} is {@code WEB-12}: the key of the project and {@code number}. {@code attention} is
     * why a person is needed (an agent's work awaits review, or its run failed), or null. */
    public record IssueView(
            UUID id,
            UUID workspaceId,
            UUID projectId,
            String key,
            int number,
            String title,
            String description,
            StatusRef status,
            Attention attention,
            Priority priority,
            ActorView assignee,
            ActorView creator,
            double position,
            Instant createdAt,
            Instant updatedAt) {
    }

    /** {@code total} counts all matching issues, so a client can tell when {@code items} was cut short. */
    public record IssuePageView(List<IssueView> items, long total) {
    }

    /** {@code createdByName} is a placeholder such as "Unknown user" when the account can no longer be found. */
    public record ProjectView(
            UUID id,
            UUID workspaceId,
            String key,
            String name,
            String description,
            UUID createdBy,
            String createdByName,
            Instant archivedAt,
            Instant createdAt,
            Instant updatedAt) {

        public boolean archived() {
            return archivedAt != null;
        }
    }

    public record CommentView(
            UUID id, UUID issueId, ActorView author, String body, Instant createdAt, List<AttachmentView> attachments) {

        public CommentView(UUID id, UUID issueId, ActorView author, String body, Instant createdAt) {
            this(id, issueId, author, body, createdAt, List.of());
        }
    }

    /** A file on an issue or a comment. */
    public record AttachmentView(UUID id, String fileName, long sizeBytes, ActorView uploader, Instant createdAt) {
    }
}
