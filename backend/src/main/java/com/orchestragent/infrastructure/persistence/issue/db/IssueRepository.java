package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IIssueRepository;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import com.orchestragent.infrastructure.persistence.issue.db.IIssueJpaRepository.ICount;
import jakarta.persistence.criteria.Predicate;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The domain {@link IIssueRepository} on Spring Data JPA. */
@Repository
@Transactional
class IssueRepository implements IIssueRepository {

    private static final Sort NEWEST_UPDATE_FIRST = Sort.by(Sort.Direction.DESC, "updatedAt", "id");

    private final IIssueJpaRepository rows;
    private final IIssueEventJpaRepository events;
    private final Clock clock;
    private final CurrentActor actor;

    IssueRepository(IIssueJpaRepository rows, IIssueEventJpaRepository events, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.events = events;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    public void insert(Issue i, IssueDescription description) {
        refusingDeletedStatus(() -> rows.insert(i.id().value(), i.workspaceId().value(), i.projectId().value(),
                i.key().value(), i.title().value(), description.value(), i.statusId().value(), i.priority().code(),
                text(i.assignee()), i.creator().value(), i.createdAt(), actor.id()));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Issue> find(WorkspaceId workspaceId, IssueKey key) {
        return rows.findByWorkspaceIdAndKey(workspaceId.value(), key.value()).map(IssueEntity::toDomain);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Issue> findForChange(WorkspaceId workspaceId, IssueKey key) {
        return rows.lockProjectOf(workspaceId.value(), key.value())
                .flatMap(project -> rows.findAndLock(workspaceId.value(), key.value())).map(IssueEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public IssueDescription description(IssueId id) {
        return new IssueDescription(rows.description(id.value()));
    }

    @Override
    public void update(Issue i, Optional<IssueDescription> description) {
        refusingDeletedStatus(() -> rows.update(i.id().value(), i.title().value(), i.statusId().value(),
                i.priority().code(), text(i.assignee()), description.map(IssueDescription::value).orElse(null),
                clock.instant(), actor.id()));
    }

    @Override
    public void delete(IssueId id) {
        rows.deleteById(id.value());
    }

    @Override
    @Transactional(readOnly = true)
    public List<Issue> list(Set<ProjectId> projects, Optional<UserId> mine, Set<StatusId> statuses,
                            Set<UserId> assignees, boolean unassigned, Set<Priority> priorities, int limit) {
        Specification<IssueEntity> matching = (issue, query, where) -> {
            List<Predicate> all = new ArrayList<>();
            all.add(issue.get("projectId").in(projects.stream().map(ProjectId::value).toList()));
            mine.map(UserId::value).ifPresent(me -> all.add(where.or(where.equal(issue.get("assigneeUserId"), me),
                    where.equal(issue.get("creatorUserId"), me))));
            if (!statuses.isEmpty()) {
                all.add(issue.get("statusId").in(statuses.stream().map(StatusId::value).toList()));
            }
            if (unassigned || !assignees.isEmpty()) {
                List<Predicate> any = new ArrayList<>();
                if (unassigned) {
                    any.add(issue.get("assigneeUserId").isNull());
                }
                if (!assignees.isEmpty()) {
                    any.add(issue.get("assigneeUserId").in(assignees.stream().map(UserId::value).toList()));
                }
                all.add(where.or(any.toArray(Predicate[]::new)));
            }
            if (!priorities.isEmpty()) {
                all.add(issue.get("priority").in(priorities.stream().map(Priority::code).toList()));
            }
            return where.and(all.toArray(Predicate[]::new));
        };
        return rows.findBy(matching, found -> found.sortBy(NEWEST_UPDATE_FIRST).limit(limit).all()).stream()
                .map(IssueEntity::toDomain).toList();
    }

    @Override
    public void insertEvent(IssueEvent e) {
        events.insert(e.id(), e.issueId().value(), e.kind().code(), e.actor().value(), e.source().code(),
                e.statusFrom().map(StatusName::value).orElse(null), e.statusTo().map(StatusName::value).orElse(null),
                text(e.assigneeFrom()), text(e.assigneeTo()), e.at(), actor.id());
    }

    @Override
    @Transactional(readOnly = true)
    public List<IssueEvent> events(IssueId id) {
        return events.findByIssueIdOrderByCreatedAtAscIdAsc(id.value()).stream().map(IssueEventEntity::toDomain).toList();
    }

    @Override
    public void moveAll(Status from, Status to, UserId by, ChangeSource source) {
        rows.moveAll(from.id().value(), from.name().value(), to.id().value(), to.name().value(), by.value(),
                source.code(), clock.instant(), actor.id());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<ProjectId, Integer> countByProject(WorkspaceId workspaceId) {
        return counts(rows.countByProject(workspaceId.value()), row -> new ProjectId(row.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<StatusId, Integer> countByStatus(WorkspaceId workspaceId) {
        return counts(rows.countByStatus(workspaceId.value()), row -> new StatusId(row.getId()));
    }

    private static <T> Map<T, Integer> counts(List<ICount> counted, Function<ICount, T> id) {
        return counted.stream().collect(Collectors.toMap(id, ICount::getIssues));
    }

    /** As text, because the driver cannot tell the type of a null ID. */
    private static String text(Optional<UserId> person) {
        return person.map(UserId::toString).orElse(null);
    }

    /** The use cases check the status first; it can still be deleted before this row is written. */
    private static void refusingDeletedStatus(Runnable write) {
        try {
            write.run();
        } catch (DataIntegrityViolationException e) {
            if (String.valueOf(e.getMostSpecificCause().getMessage()).contains("issues_status_fk")) {
                throw IssueFailures.statusNotFound();
            }
            throw e;
        }
    }
}
