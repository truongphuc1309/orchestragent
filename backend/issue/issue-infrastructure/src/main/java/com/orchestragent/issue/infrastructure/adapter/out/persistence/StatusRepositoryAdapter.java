package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.issue.domain.StatusId;
import com.orchestragent.issue.domain.StatusRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class StatusRepositoryAdapter implements StatusRepository {

    /** An ID no status has, for "exclude nothing" in the name check. */
    private static final UUID NO_STATUS = new UUID(0, 0);

    /**
     * Plain SQL so a name that is already taken (two requests creating the starting statuses of a new
     * workspace at once) is skipped instead of failing: the unique index on the lower-cased name decides.
     */
    private static final String INSERT_IF_ABSENT = """
            INSERT INTO issue.statuses (id, workspace_id, name, color, category, position, created_at, updated_at)
            VALUES (:id, :workspaceId, :name, :color, :category, :position, :createdAt, :updatedAt)
            ON CONFLICT DO NOTHING
            """;

    private final StatusJpaRepository jpa;
    private final JdbcClient jdbc;

    StatusRepositoryAdapter(StatusJpaRepository jpa, JdbcClient jdbc) {
        this.jpa = jpa;
        this.jdbc = jdbc;
    }

    @Override
    public void save(Status status) {
        jpa.findById(status.id().value()).ifPresentOrElse(
                existing -> existing.update(
                        status.name(),
                        status.color().code(),
                        status.category().code(),
                        status.position(),
                        status.updatedAt()),
                () -> jpa.save(new StatusEntity(
                        status.id().value(),
                        status.workspaceId(),
                        status.name(),
                        status.color().code(),
                        status.category().code(),
                        status.position(),
                        status.createdAt(),
                        status.updatedAt())));
    }

    @Override
    public void delete(Status status) {
        jpa.deleteById(status.id().value());
    }

    @Override
    public Optional<Status> find(UUID workspaceId, StatusId id) {
        return jpa.findByIdAndWorkspaceId(id.value(), workspaceId).map(StatusRepositoryAdapter::toDomain);
    }

    @Override
    public List<Status> findAll(UUID workspaceId) {
        return jpa.findByWorkspaceIdOrderByPositionAsc(workspaceId).stream()
                .map(StatusRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public boolean nameExists(UUID workspaceId, String name, StatusId except) {
        return jpa.nameExists(workspaceId, name, except == null ? NO_STATUS : except.value());
    }

    @Override
    public void insertIfAbsent(List<Status> statuses) {
        for (Status status : statuses) {
            jdbc.sql(INSERT_IF_ABSENT)
                    .param("id", status.id().value())
                    .param("workspaceId", status.workspaceId())
                    .param("name", status.name())
                    .param("color", status.color().code())
                    .param("category", status.category().code())
                    .param("position", status.position())
                    .param("createdAt", java.sql.Timestamp.from(status.createdAt()))
                    .param("updatedAt", java.sql.Timestamp.from(status.updatedAt()))
                    .update();
        }
    }

    private static Status toDomain(StatusEntity entity) {
        return new Status(
                new StatusId(entity.getId()),
                entity.getWorkspaceId(),
                entity.getName(),
                StatusColor.fromCode(entity.getColor()),
                StatusCategory.fromCode(entity.getCategory()),
                entity.getPosition(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
