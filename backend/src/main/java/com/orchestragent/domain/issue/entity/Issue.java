package com.orchestragent.domain.issue.entity;

import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueTitle;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

/** A piece of work in a project. Its description is kept apart, because only the issue's own page needs it. */
public record Issue(IssueId id, WorkspaceId workspaceId, ProjectId projectId, IssueKey key, IssueTitle title,
                    StatusId statusId, Priority priority, Optional<UserId> assignee, UserId creator, Instant createdAt,
                    Instant updatedAt) {

    public Issue {
        Objects.requireNonNull(id);
        Objects.requireNonNull(workspaceId);
        Objects.requireNonNull(projectId);
        Objects.requireNonNull(key);
        Objects.requireNonNull(title);
        Objects.requireNonNull(statusId);
        Objects.requireNonNull(priority);
        Objects.requireNonNull(assignee);
        Objects.requireNonNull(creator);
        Objects.requireNonNull(createdAt);
        Objects.requireNonNull(updatedAt);
    }

    /** The issue with other values; its key, project and creator never change. */
    public Issue with(IssueTitle newTitle, StatusId newStatus, Priority newPriority, Optional<UserId> newAssignee) {
        return new Issue(id, workspaceId, projectId, key, newTitle, newStatus, newPriority, newAssignee, creator,
                createdAt, updatedAt);
    }
}
