package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** Row of issue.statuses. */
@Entity
@Table(schema = "issue", name = "statuses")
class StatusEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "color", nullable = false)
    private String color;

    @Column(name = "category", nullable = false)
    private String category;

    @Column(name = "position", nullable = false)
    private int position;

    protected StatusEntity() {
    }

    Status toDomain() {
        return new Status(new StatusId(id), new WorkspaceId(workspaceId), new StatusName(name), StatusColor.of(color),
                StatusCategory.of(category), position);
    }
}
