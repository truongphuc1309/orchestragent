package com.orchestragent.domain.identity.entity;

import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * A machine connected with orchestragent login. {@code machineId} is the label the CLI keeps in its data folder;
 * {@code familyId} is the family of the machine's current tokens. Holds no secret.
 */
public record Machine(
        UUID id,
        UserId userId,
        UUID machineId,
        String hostname,
        String os,
        String cliVersion,
        UUID familyId,
        Instant connectedAt,
        Instant lastSeenAt) {

    public Machine {
        Objects.requireNonNull(id);
        Objects.requireNonNull(userId);
        Objects.requireNonNull(machineId);
        Objects.requireNonNull(hostname);
        Objects.requireNonNull(os);
        Objects.requireNonNull(cliVersion);
        Objects.requireNonNull(familyId);
        Objects.requireNonNull(connectedAt);
        Objects.requireNonNull(lastSeenAt);
    }
}
