package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The domain {@link IProjectRepository} on Spring Data JPA. */
@Repository
@Transactional
class ProjectRepository implements IProjectRepository {

    private final IProjectJpaRepository rows;
    private final Clock clock;
    private final CurrentActor actor;

    ProjectRepository(IProjectJpaRepository rows, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    public void insert(Project p) {
        int inserted = rows.insertUnlessKeyTaken(p.id().value(), p.workspaceId().value(), p.key().value(),
                p.name().value(), p.description().value(), p.createdAt(), actor.id());
        if (inserted == 0) {
            throw IssueFailures.projectKeyTaken();
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Project> find(WorkspaceId workspaceId, ProjectKey key) {
        return rows.findByWorkspaceIdAndKey(workspaceId.value(), key.value()).map(ProjectEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Project> listByWorkspace(WorkspaceId workspaceId) {
        return rows.findByWorkspaceId(workspaceId.value()).stream().map(ProjectEntity::toDomain).toList();
    }

    @Override
    public boolean edit(WorkspaceId workspaceId, ProjectKey key, Optional<ProjectName> name,
                        Optional<ProjectDescription> description) {
        return rows.editActive(workspaceId.value(), key.value(), name.map(ProjectName::value).orElse(null),
                description.map(ProjectDescription::value).orElse(null), clock.instant(), actor.id()) > 0;
    }

    @Override
    public void archive(WorkspaceId workspaceId, ProjectKey key, Instant at) {
        rows.archive(workspaceId.value(), key.value(), at, clock.instant(), actor.id());
    }

    @Override
    public void restore(WorkspaceId workspaceId, ProjectKey key) {
        rows.restore(workspaceId.value(), key.value(), clock.instant(), actor.id());
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public OptionalInt takeIssueNumber(WorkspaceId workspaceId, ProjectKey key) {
        return rows.takeIssueNumber(workspaceId.value(), key.value(), clock.instant(), actor.id())
                .map(OptionalInt::of).orElseGet(OptionalInt::empty);
    }
}
