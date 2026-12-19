package com.orchestragent.infrastructure.persistence.workspace.db;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

/** Primary key of workspace.members. */
class MemberKey implements Serializable {

    private UUID workspaceId;
    private UUID userId;

    protected MemberKey() {
    }

    MemberKey(UUID workspaceId, UUID userId) {
        this.workspaceId = workspaceId;
        this.userId = userId;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof MemberKey k && Objects.equals(workspaceId, k.workspaceId) && Objects.equals(userId, k.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(workspaceId, userId);
    }
}
