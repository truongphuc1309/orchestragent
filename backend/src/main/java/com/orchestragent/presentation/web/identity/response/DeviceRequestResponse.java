package com.orchestragent.presentation.web.identity.response;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import java.time.Instant;

public record DeviceRequestResponse(String userCode, String hostname, String os, String cliVersion, String ipAddress,
                                    String state, Instant expiresAt) {
    public static DeviceRequestResponse of(DeviceRequest r) {
        return new DeviceRequestResponse(r.userCode(), r.hostname(), r.os(), r.cliVersion(), r.ipAddress(),
                r.state().wire(), r.expiresAt());
    }
}
