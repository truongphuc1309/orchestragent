package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueFilter;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueKey;
import com.orchestragent.issue.domain.IssueList;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Positions;
import com.orchestragent.issue.domain.Priority;
import com.orchestragent.issue.domain.ProjectId;
import com.orchestragent.issue.domain.ProjectKey;
import com.orchestragent.issue.domain.Attention;
import com.orchestragent.issue.domain.StatusId;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class IssueRepositoryAdapter implements IssueRepository {

    /** Newest first. Numbers are per project, so the creation time orders issues of different projects. */
    private static final Sort NEWEST_FIRST =
            Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));

    /**
     * Moves a whole column in one statement. Every moved issue is shifted by the same amount, which keeps
     * their order and puts the first of them one step below the target's last issue (positions may be
     * negative, so the shift starts from the moved column's smallest position); the attention is settled
     * because the status changed under them, which is what a person's move does too.
     */
    private static final String MOVE_ALL = """
            UPDATE issue.issues
            SET status_id = :to,
                attention = NULL,
                position = position
                    + COALESCE((SELECT MAX(position) FROM issue.issues WHERE workspace_id = :workspaceId AND status_id = :to), 0)
                    - (SELECT MIN(position) FROM issue.issues WHERE workspace_id = :workspaceId AND status_id = :from)
                    + :step,
                updated_at = now()
            WHERE workspace_id = :workspaceId AND status_id = :from
            """;

    private final IssueJpaRepository jpa;
    private final JdbcClient jdbc;

    IssueRepositoryAdapter(IssueJpaRepository jpa, JdbcClient jdbc) {
        this.jpa = jpa;
        this.jdbc = jdbc;
    }

    @Override
    public void save(Issue issue) {
        jpa.findById(issue.id().value()).ifPresentOrElse(
                existing -> existing.update(
                        issue.title(),
                        issue.description(),
                        issue.statusId().value(),
                        attention(issue),
                        issue.priority().code(),
                        assigneeType(issue),
                        issue.assignee() == null ? null : issue.assignee().id(),
                        issue.position(),
                        issue.updatedAt()),
                () -> jpa.save(new IssueEntity(
                        issue.id().value(),
                        issue.workspaceId(),
                        issue.projectId().value(),
                        issue.key().project().value(),
                        issue.number(),
                        issue.title(),
                        issue.description(),
                        issue.statusId().value(),
                        attention(issue),
                        issue.priority().code(),
                        assigneeType(issue),
                        issue.assignee() == null ? null : issue.assignee().id(),
                        issue.creator().type().code(),
                        issue.creator().id(),
                        issue.position(),
                        issue.createdAt(),
                        issue.updatedAt())));
    }

    @Override
    public void delete(Issue issue) {
        jpa.deleteById(issue.id().value());
    }

    @Override
    public Optional<Issue> find(UUID workspaceId, IssueId id) {
        return jpa.findByIdAndWorkspaceId(id.value(), workspaceId).map(IssueRepositoryAdapter::toDomain);
    }

    @Override
    public Optional<Issue> findByNumber(UUID workspaceId, ProjectId projectId, int number) {
        return jpa.findByWorkspaceIdAndProjectIdAndNumber(workspaceId, projectId.value(), number)
                .map(IssueRepositoryAdapter::toDomain);
    }

    @Override
    public IssueList list(UUID workspaceId, IssueFilter filter, int limit) {
        Page<IssueEntity> page =
                jpa.findAll(matching(workspaceId, filter), PageRequest.of(0, limit, NEWEST_FIRST));
        return new IssueList(page.getContent().stream().map(IssueRepositoryAdapter::toDomain).toList(), page.getTotalElements());
    }

    @Override
    public List<Issue> findByStatus(UUID workspaceId, StatusId statusId) {
        return jpa.findByWorkspaceIdAndStatusIdOrderByPositionAscCreatedAtAsc(workspaceId, statusId.value()).stream()
                .map(IssueRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public OptionalDouble maxPosition(UUID workspaceId, StatusId statusId) {
        return jpa.maxPosition(workspaceId, statusId.value())
                .map(OptionalDouble::of)
                .orElseGet(OptionalDouble::empty);
    }

    @Override
    public Map<UUID, Long> countByStatus(UUID workspaceId) {
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : jpa.countByStatus(workspaceId)) {
            counts.put((UUID) row[0], (Long) row[1]);
        }
        return counts;
    }

    @Override
    public int moveAll(UUID workspaceId, StatusId from, StatusId to) {
        return jdbc.sql(MOVE_ALL)
                .param("workspaceId", workspaceId)
                .param("from", from.value())
                .param("to", to.value())
                .param("step", Positions.STEP)
                .update();
    }

    private static Specification<IssueEntity> matching(UUID workspaceId, IssueFilter filter) {
        return (root, query, builder) -> {
            List<Predicate> all = new ArrayList<>();
            all.add(builder.equal(root.get("workspaceId"), workspaceId));
            if (!filter.projectIds().isEmpty()) {
                all.add(root.get("projectId").in(filter.projectIds()));
            }
            if (!filter.statusIds().isEmpty()) {
                all.add(root.get("statusId").in(filter.statusIds()));
            }
            if (!filter.priorities().isEmpty()) {
                all.add(root.get("priority").in(filter.priorities().stream().map(Priority::code).toList()));
            }
            if (filter.filtersAssignee()) {
                List<Predicate> any = new ArrayList<>();
                if (!filter.assigneeIds().isEmpty()) {
                    any.add(root.get("assigneeId").in(filter.assigneeIds()));
                }
                if (filter.unassigned()) {
                    any.add(builder.isNull(root.get("assigneeId")));
                }
                all.add(builder.or(any.toArray(Predicate[]::new)));
            }
            return builder.and(all.toArray(Predicate[]::new));
        };
    }

    private static String attention(Issue issue) {
        return issue.attention() == null ? null : issue.attention().code();
    }

    private static String assigneeType(Issue issue) {
        return issue.assignee() == null ? null : issue.assignee().type().code();
    }

    private static Issue toDomain(IssueEntity entity) {
        Actor assignee = entity.getAssigneeId() == null
                ? null
                : new Actor(ActorType.fromCode(entity.getAssigneeType()), entity.getAssigneeId());
        return new Issue(
                new IssueId(entity.getId()),
                entity.getWorkspaceId(),
                new ProjectId(entity.getProjectId()),
                new IssueKey(new ProjectKey(entity.getProjectKey()), entity.getNumber()),
                entity.getTitle(),
                entity.getDescription(),
                new StatusId(entity.getStatusId()),
                entity.getAttention() == null ? null : Attention.fromCode(entity.getAttention()),
                Priority.fromCode(entity.getPriority()),
                assignee,
                new Actor(ActorType.fromCode(entity.getCreatorType()), entity.getCreatorId()),
                entity.getPosition(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
