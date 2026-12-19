package com.orchestragent.domain.workspace.entity;

import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

/** A team's space. The key never changes; name and picture are edited by owners and admins. */
public record Workspace(WorkspaceId id, WorkspaceKey key, WorkspaceName name, Optional<Avatar> avatar,
                        Instant createdAt) {

    public Workspace {
        Objects.requireNonNull(id);
        Objects.requireNonNull(key);
        Objects.requireNonNull(name);
        Objects.requireNonNull(avatar);
        Objects.requireNonNull(createdAt);
    }
}
