package com.orchestragent.presentation.web.identity.response;

import com.orchestragent.domain.identity.entity.Machine;
import java.time.Instant;
import java.util.UUID;

public record MachineResponse(UUID id, UUID machineId, String hostname, String os, String cliVersion,
                              Instant connectedAt, Instant lastSeenAt) {
    public static MachineResponse of(Machine m) {
        return new MachineResponse(m.id(), m.machineId(), m.hostname(), m.os(), m.cliVersion(), m.connectedAt(),
                m.lastSeenAt());
    }
}
