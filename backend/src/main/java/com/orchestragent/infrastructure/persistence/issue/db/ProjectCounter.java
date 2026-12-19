package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.workspace.interfaces.gateway.IProjectCounter;
import com.orchestragent.domain.workspace.valueobject.ProjectCounts;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Answers the workspace area's questions about projects and their issues from the issue schema (design D1). */
@Component
class ProjectCounter implements IProjectCounter {

    private final IProjectJpaRepository rows;
    private final IIssueJpaRepository issues;

    ProjectCounter(IProjectJpaRepository rows, IIssueJpaRepository issues) {
        this.rows = rows;
        this.issues = issues;
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectCounts count(WorkspaceId workspaceId) {
        return new ProjectCounts(rows.countByWorkspaceIdAndArchivedAtIsNull(workspaceId.value()),
                rows.countByWorkspaceIdAndArchivedAtIsNotNull(workspaceId.value()),
                issues.countOpen(workspaceId.value()));
    }
}
