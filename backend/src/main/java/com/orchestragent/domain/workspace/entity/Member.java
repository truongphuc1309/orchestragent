package com.orchestragent.domain.workspace.entity;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

/** A person's place in a workspace. {@code lastOpenedAt} decides where the person lands after signing in. */
public record Member(WorkspaceId workspaceId, UserId userId, Role role, Instant joinedAt,
                     Optional<Instant> lastOpenedAt) {

    public Member {
        Objects.requireNonNull(workspaceId);
        Objects.requireNonNull(userId);
        Objects.requireNonNull(role);
        Objects.requireNonNull(joinedAt);
        Objects.requireNonNull(lastOpenedAt);
    }
}
