package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import com.orchestragent.domain.identity.valueobject.DeviceAuthorization;
import com.orchestragent.domain.identity.valueobject.MachineLogin;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.UUID;

/** orchestragent login: the device authorization grant (RFC 8628) of design D7. */
public interface IDeviceAuthorizationService {

    DeviceAuthorization start(UUID machineId, String hostname, String os, String cliVersion, String ipAddress);

    /** The approval page: shows the request, approves nothing. Wrong codes are counted per account. */
    DeviceRequest details(String userCode, UserId viewer);

    DeviceRequest approve(String userCode, UserId approver);

    DeviceRequest deny(String userCode, UserId denier);

    /**
     * One poll of the CLI. On approval: connects the machine (one row per person and machine ID; a new family each
     * time), revokes the family it replaced and the previous refresh token the CLI sent (same account only), and
     * returns the tokens, once.
     */
    MachineLogin exchange(String deviceCode, String previousRefreshToken);
}
