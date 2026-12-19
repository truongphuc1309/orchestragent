package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Row of issue.projects. */
@Entity
@Table(schema = "issue", name = "projects")
class ProjectEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "key", nullable = false, updatable = false)
    private String key;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "description", nullable = false)
    private String description;

    @Column(name = "archived_at")
    private Instant archivedAt;

    protected ProjectEntity() {
    }

    Project toDomain() {
        return new Project(new ProjectId(id), new WorkspaceId(workspaceId), new ProjectKey(key), new ProjectName(name),
                new ProjectDescription(description), Optional.ofNullable(archivedAt), createdAt());
    }
}
