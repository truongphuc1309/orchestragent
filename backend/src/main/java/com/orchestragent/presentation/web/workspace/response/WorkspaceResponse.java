package com.orchestragent.presentation.web.workspace.response;

import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.valueobject.Membership;
import java.time.Instant;
import java.util.UUID;

/** A workspace as one of its members sees it. {@code key} is upper case; addresses use it in lower case. */
public record WorkspaceResponse(UUID id, String key, String name, String avatarUrl, String role, Instant createdAt) {

    public static WorkspaceResponse of(Membership m) {
        Workspace w = m.workspace();
        return new WorkspaceResponse(w.id().value(), w.key().value(), w.name().value(), avatarUrl(w),
                m.member().role().code(), w.createdAt());
    }

    /** Null when the workspace has no picture. */
    public static String avatarUrl(Workspace w) {
        return w.avatar().map(a -> "/api/workspaces/" + w.id() + "/avatar/" + a.id()).orElse(null);
    }
}
