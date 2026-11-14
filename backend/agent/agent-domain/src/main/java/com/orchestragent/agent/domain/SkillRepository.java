package com.orchestragent.agent.domain;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface SkillRepository {

    /** Inserts a new skill or updates an existing one. */
    void save(Skill skill);

    void delete(Skill skill);

    Optional<Skill> find(UUID workspaceId, AgentId agentId, SkillId id);

    /** The skills of an agent by name. */
    List<Skill> findByAgent(UUID workspaceId, AgentId agentId);

    /** True when the agent already has a skill with this name, other than {@code except}. */
    boolean nameExists(AgentId agentId, String name, SkillId except);

    long countByAgent(AgentId agentId);

    /** How many skills each of the workspace's agents has (agents without skills are absent). */
    Map<UUID, Long> countsByAgent(UUID workspaceId);
}
