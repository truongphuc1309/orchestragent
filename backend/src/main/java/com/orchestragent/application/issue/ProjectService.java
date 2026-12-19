package com.orchestragent.application.issue;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IIssueRepository;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.service.IProjectService;
import com.orchestragent.domain.issue.policy.ProjectPolicy;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.transaction.annotation.Transactional;

public class ProjectService implements IProjectService {

    private final IProjectRepository projects;
    private final IIssueRepository issues;
    private final IWorkspaceAccess access;
    private final Clock clock;
    private final Supplier<UUID> ids;

    public ProjectService(IProjectRepository projects, IIssueRepository issues, IWorkspaceAccess access, Clock clock,
                          Supplier<UUID> ids) {
        this.projects = projects;
        this.issues = issues;
        this.access = access;
        this.clock = clock;
        this.ids = ids;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Project> list(UserId caller, WorkspaceId workspaceId) {
        access.require(workspaceId, caller);
        return projects.listByWorkspace(workspaceId).stream().sorted(Project.LIST_ORDER).toList();
    }

    @Override
    @Transactional
    public Project create(UserId caller, WorkspaceId workspaceId, ProjectName name, ProjectKey key,
                          ProjectDescription description) {
        requireManager(caller, workspaceId);
        Project project = new Project(new ProjectId(ids.get()), workspaceId, key, name, description, Optional.empty(),
                clock.instant().truncatedTo(ChronoUnit.MICROS));
        projects.insert(project);
        return project;
    }

    @Override
    @Transactional
    public Project edit(UserId caller, WorkspaceId workspaceId, ProjectKey key, Optional<ProjectName> name,
                        Optional<ProjectDescription> description) {
        requireManager(caller, workspaceId);
        boolean edited = projects.edit(workspaceId, key, name, description);
        Project project = find(workspaceId, key);
        if (!edited) {
            throw IssueFailures.projectArchived();
        }
        return project;
    }

    @Override
    @Transactional
    public Project archive(UserId caller, WorkspaceId workspaceId, ProjectKey key) {
        requireManager(caller, workspaceId);
        projects.archive(workspaceId, key, clock.instant().truncatedTo(ChronoUnit.MICROS));
        return find(workspaceId, key);
    }

    @Override
    @Transactional
    public Project restore(UserId caller, WorkspaceId workspaceId, ProjectKey key) {
        requireManager(caller, workspaceId);
        projects.restore(workspaceId, key);
        return find(workspaceId, key);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<ProjectId, Integer> issueCounts(UserId caller, WorkspaceId workspaceId) {
        access.require(workspaceId, caller);
        return issues.countByProject(workspaceId);
    }

    private Project find(WorkspaceId workspaceId, ProjectKey key) {
        return projects.find(workspaceId, key).orElseThrow(IssueFailures::projectNotFound);
    }

    private void requireManager(UserId caller, WorkspaceId workspaceId) {
        if (!ProjectPolicy.canManage(access.require(workspaceId, caller).role())) {
            throw IssueFailures.projectForbidden();
        }
    }
}
