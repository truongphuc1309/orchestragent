package com.orchestragent.agent.infrastructure.adapter.out.persistence;

import com.orchestragent.agent.domain.AgentId;
import com.orchestragent.agent.domain.Skill;
import com.orchestragent.agent.domain.SkillId;
import com.orchestragent.agent.domain.SkillRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
class SkillRepositoryAdapter implements SkillRepository {

    /** An ID no skill has, for "any skill" in the name check (a null parameter confuses PostgreSQL). */
    private static final UUID NO_SKILL = new UUID(0, 0);

    private final SkillJpaRepository jpa;

    SkillRepositoryAdapter(SkillJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(Skill skill) {
        jpa.findById(skill.id().value()).ifPresentOrElse(
                existing -> existing.update(skill.name(), skill.description(), skill.content(), skill.updatedAt()),
                () -> jpa.save(new SkillEntity(
                        skill.id().value(),
                        skill.workspaceId(),
                        skill.agentId().value(),
                        skill.name(),
                        skill.description(),
                        skill.content(),
                        skill.createdAt(),
                        skill.updatedAt())));
    }

    @Override
    public void delete(Skill skill) {
        jpa.deleteById(skill.id().value());
    }

    @Override
    public Optional<Skill> find(UUID workspaceId, AgentId agentId, SkillId id) {
        return jpa.findByIdAndWorkspaceIdAndAgentId(id.value(), workspaceId, agentId.value())
                .map(SkillRepositoryAdapter::toDomain);
    }

    @Override
    public List<Skill> findByAgent(UUID workspaceId, AgentId agentId) {
        return jpa.findByWorkspaceIdAndAgentIdOrderByNameAsc(workspaceId, agentId.value()).stream()
                .map(SkillRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public boolean nameExists(AgentId agentId, String name, SkillId except) {
        return jpa.nameExists(agentId.value(), name, except == null ? NO_SKILL : except.value());
    }

    @Override
    public long countByAgent(AgentId agentId) {
        return jpa.countByAgentId(agentId.value());
    }

    @Override
    public Map<UUID, Long> countsByAgent(UUID workspaceId) {
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : jpa.countsByAgent(workspaceId)) {
            counts.put((UUID) row[0], (Long) row[1]);
        }
        return counts;
    }

    private static Skill toDomain(SkillEntity entity) {
        return new Skill(
                new SkillId(entity.getId()),
                new AgentId(entity.getAgentId()),
                entity.getWorkspaceId(),
                entity.getName(),
                entity.getDescription(),
                entity.getContent(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
