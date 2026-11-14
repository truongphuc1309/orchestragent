package com.orchestragent.agent.application;

import com.orchestragent.agent.application.Views.SkillView;
import com.orchestragent.agent.domain.Agent;
import com.orchestragent.agent.domain.AgentId;
import com.orchestragent.agent.domain.AgentPolicy;
import com.orchestragent.agent.domain.AgentRepository;
import com.orchestragent.agent.domain.Skill;
import com.orchestragent.agent.domain.SkillId;
import com.orchestragent.agent.domain.SkillRepository;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The skills of an agent: any member reads them, the creator of the agent, admins and owners change them (the same
 * people who may edit the agent), and an archived agent's skills are frozen like the rest of it. A skill is the
 * text of a {@code SKILL.md}; its name and description are read from that text, and its name is unique per agent.
 */
@Service
public class SkillService {

    private final SkillRepository skills;
    private final AgentRepository agents;
    private final WorkspaceAccess access;
    private final Clock clock;

    SkillService(SkillRepository skills, AgentRepository agents, WorkspaceAccess access, Clock clock) {
        this.skills = skills;
        this.agents = agents;
        this.access = access;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<SkillView> list(UUID userId, UUID workspaceId, UUID agentId) {
        access.requireMember(workspaceId, userId);
        Agent agent = loadAgent(workspaceId, agentId);
        return skills.findByAgent(workspaceId, agent.id()).stream().map(SkillService::view).toList();
    }

    @Transactional
    public SkillView create(UUID userId, UUID workspaceId, UUID agentId, String content) {
        Agent agent = loadManageable(userId, workspaceId, agentId);
        agent.requireActive();
        Skill skill = Skill.create(agent, content, clock.instant());
        if (skills.countByAgent(agent.id()) >= Skill.MAX_PER_AGENT) {
            throw new ConflictException(
                    "skill.limit_reached", "An agent can have at most " + Skill.MAX_PER_AGENT + " skills");
        }
        requireNameFree(agent.id(), skill.name(), null);
        skills.save(skill);
        return view(skill);
    }

    @Transactional
    public SkillView update(UUID userId, UUID workspaceId, UUID agentId, UUID skillId, String content) {
        Agent agent = loadManageable(userId, workspaceId, agentId);
        agent.requireActive();
        Skill skill = load(workspaceId, agent.id(), skillId);
        // The new text is read and the name checked before the skill changes, so a refused edit leaves it as it was.
        Skill.Parsed parsed = Skill.parse(content);
        requireNameFree(agent.id(), parsed.name(), skill.id());
        if (skill.replace(content, clock.instant())) {
            skills.save(skill);
        }
        return view(skill);
    }

    @Transactional
    public void delete(UUID userId, UUID workspaceId, UUID agentId, UUID skillId) {
        Agent agent = loadManageable(userId, workspaceId, agentId);
        agent.requireActive();
        skills.delete(load(workspaceId, agent.id(), skillId));
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private Agent loadManageable(UUID userId, UUID workspaceId, UUID agentId) {
        WorkspaceRole role = access.requireRole(workspaceId, userId, WorkspaceRole.MEMBER);
        Agent agent = loadAgent(workspaceId, agentId);
        if (!AgentPolicy.canManage(agent.createdBy().equals(userId), role.atLeast(WorkspaceRole.ADMIN))) {
            throw new ForbiddenException(
                    "agent.manage_forbidden", "Only the creator of an agent, an admin or an owner can change it");
        }
        return agent;
    }

    private Agent loadAgent(UUID workspaceId, UUID agentId) {
        return agents.find(workspaceId, new AgentId(agentId)).orElseThrow(AgentService::notFound);
    }

    private Skill load(UUID workspaceId, AgentId agentId, UUID skillId) {
        return skills.find(workspaceId, agentId, new SkillId(skillId))
                .orElseThrow(() -> new NotFoundException("skill.not_found", "Skill not found"));
    }

    private void requireNameFree(AgentId agentId, String name, SkillId except) {
        if (skills.nameExists(agentId, name, except)) {
            throw new ConflictException("skill.name_taken", "This agent already has a skill called " + name);
        }
    }

    private static SkillView view(Skill skill) {
        return new SkillView(skill.id().value(), skill.name(), skill.description(), skill.content(), skill.updatedAt());
    }
}
