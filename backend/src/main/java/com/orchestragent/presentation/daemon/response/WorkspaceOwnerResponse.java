package com.orchestragent.presentation.daemon.response;

import java.util.UUID;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record WorkspaceOwnerResponse(UUID id, String displayName) {
}
