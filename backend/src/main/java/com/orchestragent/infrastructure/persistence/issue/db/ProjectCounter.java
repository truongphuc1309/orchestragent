package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.workspace.interfaces.gateway.IProjectCounter;
import com.orchestragent.domain.workspace.valueobject.ProjectCounts;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Answers the workspace area's question about projects from the issue schema (design D1). */
@Component
class ProjectCounter implements IProjectCounter {

    private final IProjectJpaRepository rows;

    ProjectCounter(IProjectJpaRepository rows) {
        this.rows = rows;
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectCounts count(WorkspaceId workspaceId) {
        return new ProjectCounts(rows.countByWorkspaceIdAndArchivedAtIsNull(workspaceId.value()),
                rows.countByWorkspaceIdAndArchivedAtIsNotNull(workspaceId.value()));
    }
}
