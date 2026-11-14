package com.orchestragent.agent.infrastructure.adapter.out.persistence;

import com.orchestragent.agent.domain.Agent;
import com.orchestragent.agent.domain.AgentId;
import com.orchestragent.agent.domain.AgentRepository;
import com.orchestragent.agent.domain.Effort;
import com.orchestragent.agent.domain.PermissionMode;
import com.orchestragent.agent.domain.RuntimeId;
import com.orchestragent.shared.image.Avatar;
import com.orchestragent.shared.image.ImageType;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class AgentRepositoryAdapter implements AgentRepository {

    /** An ID no agent has, for "any agent" in the name check (a null parameter confuses PostgreSQL). */
    private static final UUID NO_AGENT = new UUID(0, 0);

    private final AgentJpaRepository jpa;
    private final JdbcClient jdbc;

    AgentRepositoryAdapter(AgentJpaRepository jpa, JdbcClient jdbc) {
        this.jpa = jpa;
        this.jdbc = jdbc;
    }

    @Override
    public void save(Agent agent) {
        jpa.findById(agent.id().value()).ifPresentOrElse(
                existing -> existing.update(
                        agent.name(),
                        agent.instructions(),
                        agent.runtimeId().value(),
                        agent.model(),
                        agent.effort() == null ? null : agent.effort().code(),
                        agent.permissionMode() == null ? null : agent.permissionMode().code(),
                        agent.archivedAt()),
                () -> jpa.save(new AgentEntity(
                        agent.id().value(),
                        agent.workspaceId(),
                        agent.name(),
                        agent.instructions(),
                        agent.runtimeId().value(),
                        agent.model(),
                        agent.effort() == null ? null : agent.effort().code(),
                        agent.permissionMode() == null ? null : agent.permissionMode().code(),
                        agent.createdBy(),
                        agent.archivedAt(),
                        agent.createdAt())));
    }

    @Override
    public Optional<Agent> find(UUID workspaceId, AgentId id) {
        return jpa.findByIdAndWorkspaceId(id.value(), workspaceId).map(AgentRepositoryAdapter::toDomain);
    }

    @Override
    public List<Agent> findByWorkspace(UUID workspaceId, boolean includeArchived) {
        return jpa.findByWorkspace(workspaceId, includeArchived).stream().map(AgentRepositoryAdapter::toDomain).toList();
    }

    @Override
    public List<Agent> findByIds(UUID workspaceId, Collection<AgentId> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return jpa.findByWorkspaceIdAndIdIn(workspaceId, ids.stream().map(AgentId::value).toList()).stream()
                .map(AgentRepositoryAdapter::toDomain)
                .toList();
    }

    /** The sub-select locks the row and keeps its old values, which {@code RETURNING} then reports. */
    @Override
    public Optional<Avatar> replaceAvatar(UUID workspaceId, AgentId id, Avatar avatar) {
        return jdbc.sql("""
                        UPDATE agent.agents AS a
                        SET avatar_id = CAST(:avatarId AS uuid), avatar_type = CAST(:avatarType AS text)
                        FROM (SELECT id, avatar_id, avatar_type FROM agent.agents
                              WHERE id = :id AND workspace_id = :workspaceId FOR UPDATE) AS old
                        WHERE a.id = old.id
                        RETURNING old.avatar_id, old.avatar_type
                        """)
                .param("id", id.value())
                .param("workspaceId", workspaceId)
                .param("avatarId", avatar == null ? null : avatar.id())
                .param("avatarType", avatar == null ? null : avatar.type().name())
                .query((rs, row) -> avatarOf(rs.getObject("avatar_id", UUID.class), rs.getString("avatar_type")))
                .list()
                .stream()
                .filter(Objects::nonNull)
                .findFirst();
    }

    @Override
    public boolean activeNameExists(UUID workspaceId, String name, AgentId except) {
        return jpa.activeNameExists(workspaceId, name, except == null ? NO_AGENT : except.value());
    }

    private static Avatar avatarOf(UUID avatarId, String avatarType) {
        return avatarId == null ? null : new Avatar(avatarId, ImageType.valueOf(avatarType));
    }

    private static Agent toDomain(AgentEntity entity) {
        return new Agent(
                new AgentId(entity.getId()),
                entity.getWorkspaceId(),
                entity.getName(),
                entity.getInstructions(),
                new RuntimeId(entity.getRuntimeId()),
                entity.getModel(),
                Effort.fromCode(entity.getEffort()),
                PermissionMode.fromCode(entity.getPermissionMode()),
                avatarOf(entity.getAvatarId(), entity.getAvatarType()),
                entity.getCreatedBy(),
                entity.getArchivedAt(),
                entity.getCreatedAt());
    }
}
