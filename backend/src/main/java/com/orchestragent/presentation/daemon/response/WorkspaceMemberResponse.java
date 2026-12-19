package com.orchestragent.presentation.daemon.response;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.workspace.entity.Member;
import java.time.Instant;
import java.util.UUID;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record WorkspaceMemberResponse(UUID userId, String displayName, String email, String role, Instant joinedAt) {

    /** {@code user} is null only when the account no longer exists. */
    public static WorkspaceMemberResponse of(Member m, User user) {
        return new WorkspaceMemberResponse(m.userId().value(), user == null ? "Unknown user" : user.displayName(),
                user == null ? "" : user.email(), m.role().code(), m.joinedAt());
    }
}
