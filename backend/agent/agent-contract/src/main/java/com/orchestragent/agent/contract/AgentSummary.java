package com.orchestragent.agent.contract;

import java.util.UUID;

/**
 * What other contexts may know about an agent. An archived agent still has a name but can no longer be assigned.
 * {@code avatarUrl} is where members can fetch its picture, or null when it has none.
 */
public record AgentSummary(UUID id, UUID workspaceId, String name, boolean archived, String avatarUrl) {

    public AgentSummary(UUID id, UUID workspaceId, String name, boolean archived) {
        this(id, workspaceId, name, archived, null);
    }
}
