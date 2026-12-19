package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Clock;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The domain {@link IStatusRepository} on Spring Data JPA. */
@Repository
@Transactional
class StatusRepository implements IStatusRepository {

    private final IStatusJpaRepository rows;
    private final Clock clock;
    private final CurrentActor actor;

    StatusRepository(IStatusJpaRepository rows, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void lock(WorkspaceId workspaceId) {
        rows.lock("issue.statuses:" + workspaceId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Status> listByWorkspace(WorkspaceId workspaceId) {
        return rows.findByWorkspaceId(workspaceId.value()).stream().map(StatusEntity::toDomain).toList();
    }

    @Override
    public void insert(Status s) {
        refusingTakenNames(() -> rows.insert(s.id().value(), s.workspaceId().value(), s.name().value(),
                s.color().code(), s.category().code(), s.position(), clock.instant(), actor.id()));
    }

    @Override
    public void update(Status s) {
        refusingTakenNames(() -> rows.update(s.id().value(), s.name().value(), s.color().code(), s.category().code(),
                s.position(), clock.instant(), actor.id()));
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void lockForDelete(StatusId id) {
        rows.lockForDelete(id.value());
    }

    @Override
    public void delete(StatusId id) {
        rows.deleteById(id.value());
    }

    /** The use cases check names first; the index also knows letters whose lower case Java and Postgres see differently. */
    private static void refusingTakenNames(Runnable write) {
        try {
            write.run();
        } catch (DataIntegrityViolationException e) {
            if (String.valueOf(e.getMostSpecificCause().getMessage()).contains("statuses_name_unique")) {
                throw IssueFailures.statusNameTaken();
            }
            throw e;
        }
    }
}
