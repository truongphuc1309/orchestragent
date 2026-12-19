package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueTitle;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Optional;
import java.util.UUID;

/** Row of issue.issues. Its description is not mapped, so that a list of 500 issues does not load 500 long texts. */
@Entity
@Table(schema = "issue", name = "issues")
class IssueEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(name = "key", nullable = false, updatable = false)
    private String key;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "status_id", nullable = false)
    private UUID statusId;

    @Column(name = "priority", nullable = false)
    private String priority;

    @Column(name = "assignee_user_id")
    private UUID assigneeUserId;

    @Column(name = "creator_user_id", nullable = false, updatable = false)
    private UUID creatorUserId;

    protected IssueEntity() {
    }

    Issue toDomain() {
        return new Issue(new IssueId(id), new WorkspaceId(workspaceId), new ProjectId(projectId),
                IssueKey.inAddress(key), new IssueTitle(title), new StatusId(statusId), Priority.of(priority),
                Optional.ofNullable(assigneeUserId).map(UserId::new), new UserId(creatorUserId), createdAt(),
                updatedAt());
    }
}
