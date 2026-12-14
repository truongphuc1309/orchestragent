package com.orchestragent.domain.identity.valueobject;

import java.time.Duration;

/** What the CLI gets when it starts a login. The device code is a secret: see toString. */
public record DeviceAuthorization(String deviceCode, String userCode, Duration expiresIn, Duration interval) {

    @Override
    public String toString() {
        return "DeviceAuthorization[userCode=" + userCode + "]";
    }
}
