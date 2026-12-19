package com.orchestragent.presentation.daemon.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record RefreshRequest(@NotBlank @Size(max = 4096) String refreshToken) {
    @Override
    public String toString() {
        return "RefreshRequest[]";
    }
}
