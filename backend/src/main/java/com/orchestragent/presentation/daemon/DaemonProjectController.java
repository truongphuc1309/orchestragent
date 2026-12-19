package com.orchestragent.presentation.daemon;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.interfaces.service.IProjectService;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.presentation.daemon.request.CreateProjectRequest;
import com.orchestragent.presentation.daemon.request.EditProjectRequest;
import com.orchestragent.presentation.daemon.response.ProjectResponse;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** orchestragent project ...: the same use cases and rules as the web app, with the role of the person who connected the
 * machine.
 */
@RestController
@RequestMapping("/api/daemon/workspaces/{id}/projects")
class DaemonProjectController {

    private final ICurrentUser currentUser;
    private final IProjectService projects;

    DaemonProjectController(ICurrentUser currentUser, IProjectService projects) {
        this.currentUser = currentUser;
        this.projects = projects;
    }

    @GetMapping
    List<ProjectResponse> list(@PathVariable UUID id) {
        WorkspaceId workspace = new WorkspaceId(id);
        List<Project> all = projects.list(me(), workspace);
        Map<ProjectId, Integer> counts = projects.issueCounts(me(), workspace);
        return all.stream().map(p -> ProjectResponse.of(p, counts.getOrDefault(p.id(), 0))).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ProjectResponse create(@PathVariable UUID id, @RequestBody CreateProjectRequest request) {
        return counted(id, projects.create(me(), new WorkspaceId(id), new ProjectName(request.name()),
                new ProjectKey(request.key()), new ProjectDescription(request.description())));
    }

    @PatchMapping("/{key}")
    ProjectResponse edit(@PathVariable UUID id, @PathVariable String key, @RequestBody EditProjectRequest request) {
        return counted(id, projects.edit(me(), new WorkspaceId(id), ProjectKey.inAddress(key),
                Optional.ofNullable(request.name()).map(ProjectName::new),
                Optional.ofNullable(request.description()).map(ProjectDescription::new)));
    }

    @PostMapping("/{key}/archive")
    ProjectResponse archive(@PathVariable UUID id, @PathVariable String key) {
        return counted(id, projects.archive(me(), new WorkspaceId(id), ProjectKey.inAddress(key)));
    }

    @PostMapping("/{key}/restore")
    ProjectResponse restore(@PathVariable UUID id, @PathVariable String key) {
        return counted(id, projects.restore(me(), new WorkspaceId(id), ProjectKey.inAddress(key)));
    }

    private ProjectResponse counted(UUID id, Project project) {
        return ProjectResponse.of(project,
                projects.issueCounts(me(), new WorkspaceId(id)).getOrDefault(project.id(), 0));
    }

    private UserId me() {
        return currentUser.require().userId();
    }
}
