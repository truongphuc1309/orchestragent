package com.orchestragent.domain.shared.interfaces.gateway;

import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Who is calling. Implemented by the security layer; controllers reach the caller only through this port. */
public interface ICurrentUser {

    Optional<Caller> caller();

    default Caller require() {
        return caller().orElseThrow(() -> new IllegalStateException("No signed-in caller"));
    }

    /** {@code machineRowId} is the machines row of a machine token, null for a browser. */
    record Caller(UserId userId, UUID machineRowId, Instant accessExpiresAt) {

        public Optional<UUID> machine() {
            return Optional.ofNullable(machineRowId);
        }
    }
}
