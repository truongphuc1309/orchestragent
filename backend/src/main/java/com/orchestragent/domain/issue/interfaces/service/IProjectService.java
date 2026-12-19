package com.orchestragent.domain.issue.interfaces.service;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Projects of a workspace. Outsiders get {@code workspace.not_found}; changes by a plain member {@code project.forbidden}. */
public interface IProjectService {

    /** Every project, active ones first, then by name. */
    List<Project> list(UserId caller, WorkspaceId workspaceId);

    Project create(UserId caller, WorkspaceId workspaceId, ProjectName name, ProjectKey key,
                   ProjectDescription description);

    /** Changes what is given; refused while the project is archived. */
    Project edit(UserId caller, WorkspaceId workspaceId, ProjectKey key, Optional<ProjectName> name,
                 Optional<ProjectDescription> description);

    /** Archiving an archived project changes nothing. */
    Project archive(UserId caller, WorkspaceId workspaceId, ProjectKey key);

    /** Restoring an active project changes nothing. */
    Project restore(UserId caller, WorkspaceId workspaceId, ProjectKey key);

    /** How many issues each project has; a project without issues is left out. */
    Map<ProjectId, Integer> issueCounts(UserId caller, WorkspaceId workspaceId);
}
