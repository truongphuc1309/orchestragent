package com.orchestragent.domain.issue.interfaces.repository;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;

/** Projects. Every change is one statement, so two changes at once never undo each other. */
public interface IProjectRepository {

    /** Throws {@code project.key_taken} when the workspace has a project with this key, archived or saved at once. */
    void insert(Project project);

    Optional<Project> find(WorkspaceId workspaceId, ProjectKey key);

    /** Archived ones too, in no particular order. */
    List<Project> listByWorkspace(WorkspaceId workspaceId);

    /** Changes what is given. False, and nothing changed, when there is no such active project. */
    boolean edit(WorkspaceId workspaceId, ProjectKey key, Optional<ProjectName> name,
                 Optional<ProjectDescription> description);

    /** An archived project keeps its first date. */
    void archive(WorkspaceId workspaceId, ProjectKey key, Instant at);

    void restore(WorkspaceId workspaceId, ProjectKey key);

    /**
     * The number for a new issue, given to nobody else. Until the transaction ends, other new issues of the project wait and
     * it cannot be archived. Empty when there is no such active project.
     */
    OptionalInt takeIssueNumber(WorkspaceId workspaceId, ProjectKey key);
}
