package com.orchestragent.domain.workspace.interfaces.gateway;

import com.orchestragent.domain.workspace.valueobject.ProjectCounts;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;

/**
 * What the overview needs to know about projects. Declared here because the issue area depends on this one, and areas must
 * not depend on each other in a circle.
 */
public interface IProjectCounter {

    ProjectCounts count(WorkspaceId workspaceId);
}
