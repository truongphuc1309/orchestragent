package com.orchestragent.agent.infrastructure.adapter.out.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface SkillJpaRepository extends JpaRepository<SkillEntity, UUID> {

    Optional<SkillEntity> findByIdAndWorkspaceIdAndAgentId(UUID id, UUID workspaceId, UUID agentId);

    List<SkillEntity> findByWorkspaceIdAndAgentIdOrderByNameAsc(UUID workspaceId, UUID agentId);

    long countByAgentId(UUID agentId);

    boolean existsByAgentIdAndName(UUID agentId, String name);

    /** {@code except} is never null: pass an ID that matches nothing to exclude no skill. */
    @Query("""
            select count(s) > 0 from SkillEntity s
            where s.agentId = :agentId and s.name = :name and s.id <> :except
            """)
    boolean nameExists(@Param("agentId") UUID agentId, @Param("name") String name, @Param("except") UUID except);

    @Query("select s.agentId, count(s) from SkillEntity s where s.workspaceId = :workspaceId group by s.agentId")
    List<Object[]> countsByAgent(@Param("workspaceId") UUID workspaceId);
}
