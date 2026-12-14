package com.orchestragent.presentation.daemon.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record DeviceAuthorizationRequest(
        @NotNull UUID machineId,
        @NotBlank @Size(max = 255) String hostname,
        @NotBlank @Size(max = 64) String os,
        @NotBlank @Size(max = 64) String cliVersion) {
}
