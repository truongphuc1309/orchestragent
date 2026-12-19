package com.orchestragent.infrastructure.persistence.workspace.db;

import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Clock;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The domain {@link IWorkspaceRepository} on Spring Data JPA. */
@Repository
@Transactional
class WorkspaceRepository implements IWorkspaceRepository {

    private final IWorkspaceJpaRepository rows;
    private final Clock clock;
    private final CurrentActor actor;

    WorkspaceRepository(IWorkspaceJpaRepository rows, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    public void insert(Workspace workspace) {
        int inserted = rows.insertUnlessKeyTaken(workspace.id().value(), workspace.key().value(),
                workspace.name().value(), workspace.createdAt(), actor.id());
        if (inserted == 0) {
            throw WorkspaceFailures.keyTaken();
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Workspace> findById(WorkspaceId id) {
        return rows.findById(id.value()).map(WorkspaceEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Workspace> findAllById(Collection<WorkspaceId> ids) {
        return ids.isEmpty() ? List.of()
                : rows.findAllById(ids.stream().map(WorkspaceId::value).distinct().toList()).stream()
                .map(WorkspaceEntity::toDomain).toList();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Workspace> lock(WorkspaceId id) {
        return rows.lockById(id.value()).map(WorkspaceEntity::toDomain);
    }

    @Override
    public void rename(WorkspaceId id, WorkspaceName name) {
        rows.rename(id.value(), name.value(), clock.instant(), actor.id());
    }

    @Override
    public Optional<Avatar> replaceAvatar(WorkspaceId id, Optional<Avatar> avatar) {
        Optional<Avatar> previous = rows.lockById(id.value()).orElseThrow(WorkspaceFailures::notFound).avatar();
        rows.updateAvatar(id.value(), avatar.map(Avatar::id).orElse(null),
                avatar.map(a -> a.type().mediaType()).orElse(null), clock.instant(), actor.id());
        return previous;
    }
}
