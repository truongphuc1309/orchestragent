package com.orchestragent.presentation.daemon.response;

import java.time.Instant;
import java.util.UUID;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record MachineResponse(UUID id, UUID machineId, String hostname, String os, String cliVersion,
                              Instant connectedAt, Instant lastSeenAt) {
}
