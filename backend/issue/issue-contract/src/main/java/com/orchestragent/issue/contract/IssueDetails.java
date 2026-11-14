package com.orchestragent.issue.contract;

import java.util.UUID;

/**
 * An issue as other contexts see it. {@code statusCategory} is the category of the issue's status: {@code todo}, {@code in_progress} or {@code done} (statuses
 * themselves are named by each workspace, so only the category means the same everywhere).
 * {@code assigneeType} is {@code MEMBER} or {@code AGENT}, or null with a null {@code assigneeId} when nobody
 * is assigned. {@code creatorType} and {@code creatorId} say who created the issue (the inbox tells them when an
 * agent finishes or fails). {@code key} is the human-friendly name ({@code WEB-12}: the key of project
 * {@code projectId} and {@code number}); it never changes, so it may be copied.
 */
public record IssueDetails(
        UUID id,
        UUID workspaceId,
        UUID projectId,
        String key,
        int number,
        String title,
        String description,
        String statusCategory,
        ActorType assigneeType,
        UUID assigneeId,
        ActorType creatorType,
        UUID creatorId) {

    /** True when the status is in the {@code done} category: nothing more is expected on the issue. */
    public boolean isClosed() {
        return "done".equals(statusCategory);
    }
}
