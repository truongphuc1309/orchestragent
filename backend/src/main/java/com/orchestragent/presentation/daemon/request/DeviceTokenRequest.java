package com.orchestragent.presentation.daemon.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record DeviceTokenRequest(@NotBlank @Size(max = 200) String deviceCode,
                                 @Size(max = 4096) String previousRefreshToken) {
    @Override
    public String toString() {
        return "DeviceTokenRequest[]";
    }
}
