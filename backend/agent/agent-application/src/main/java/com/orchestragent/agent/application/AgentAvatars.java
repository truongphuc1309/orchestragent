package com.orchestragent.agent.application;

import com.orchestragent.shared.image.Avatar;
import java.util.UUID;

/** Where the picture of an agent can be fetched. Members of the workspace only; see {@code AgentController}. */
final class AgentAvatars {

    private AgentAvatars() {
    }

    /** The address contains the avatar ID, which changes with every upload, so it may be cached for good. Null when there is no picture. */
    static String url(UUID workspaceId, UUID agentId, Avatar avatar) {
        return avatar == null
                ? null
                : "/api/workspaces/" + workspaceId + "/agents/" + agentId + "/avatar/" + avatar.id();
    }
}
