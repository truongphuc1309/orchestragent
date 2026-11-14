package com.orchestragent.daemon.protocol;

import java.util.List;
import java.util.UUID;

/**
 * Who the agent is: its standing instructions (markdown), the model, effort and permission mode to ask the tool for
 * (each null for the tool's or the computer's default) and its skills. {@code effort} is {@code low}, {@code medium},
 * {@code high}, {@code xhigh} or {@code max}; {@code permissionMode} is {@code plan}, {@code acceptEdits},
 * {@code auto}, {@code dontAsk} or {@code bypassPermissions}.
 */
public record AgentInfo(
        UUID id,
        String name,
        String instructions,
        String model,
        String effort,
        String permissionMode,
        List<SkillInfo> skills) {

    public AgentInfo {
        skills = skills == null ? List.of() : List.copyOf(skills);
    }

    /** An agent without effort, permission mode or skills. */
    public AgentInfo(UUID id, String name, String instructions, String model) {
        this(id, name, instructions, model, null, null, List.of());
    }
}
