package com.orchestragent.presentation.daemon.response;

import com.orchestragent.domain.workspace.valueobject.Membership;
import java.time.Instant;
import java.util.UUID;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record WorkspaceResponse(UUID id, String key, String name, String role, Instant createdAt) {

    public static WorkspaceResponse of(Membership m) {
        var w = m.workspace();
        return new WorkspaceResponse(w.id().value(), w.key().value(), w.name().value(), m.member().role().code(),
                w.createdAt());
    }
}
