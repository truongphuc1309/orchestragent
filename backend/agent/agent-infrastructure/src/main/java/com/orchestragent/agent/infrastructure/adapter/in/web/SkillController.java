package com.orchestragent.agent.infrastructure.adapter.in.web;

import com.orchestragent.agent.application.SkillService;
import com.orchestragent.agent.infrastructure.adapter.in.web.AgentDtos.SkillRequest;
import com.orchestragent.agent.infrastructure.adapter.in.web.AgentDtos.SkillResponse;
import com.orchestragent.platform.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The skills of an agent: each is the text of a SKILL.md, whose name and description the server reads from it. */
@RestController
@RequestMapping("/api/workspaces/{workspaceId}/agents/{agentId}/skills")
class SkillController {

    private final SkillService skills;

    SkillController(SkillService skills) {
        this.skills = skills;
    }

    @GetMapping
    List<SkillResponse> list(CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId) {
        return skills.list(user.id(), workspaceId, agentId).stream().map(SkillResponse::from).toList();
    }

    @PostMapping
    ResponseEntity<SkillResponse> create(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID agentId,
            @Valid @RequestBody SkillRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(SkillResponse.from(skills.create(user.id(), workspaceId, agentId, request.content())));
    }

    @PutMapping("/{skillId}")
    SkillResponse update(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID agentId,
            @PathVariable UUID skillId,
            @Valid @RequestBody SkillRequest request) {
        return SkillResponse.from(skills.update(user.id(), workspaceId, agentId, skillId, request.content()));
    }

    @DeleteMapping("/{skillId}")
    ResponseEntity<Void> delete(
            CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId, @PathVariable UUID skillId) {
        skills.delete(user.id(), workspaceId, agentId, skillId);
        return ResponseEntity.noContent().build();
    }
}
