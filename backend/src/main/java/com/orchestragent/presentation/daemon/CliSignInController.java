package com.orchestragent.presentation.daemon;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.interfaces.service.IDeviceAuthorizationService;
import com.orchestragent.domain.identity.interfaces.service.IMachineService;
import com.orchestragent.domain.identity.interfaces.service.ISessionService;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.identity.valueobject.DeviceAuthorization;
import com.orchestragent.domain.identity.valueobject.MachineLogin;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.presentation.daemon.request.DeviceAuthorizationRequest;
import com.orchestragent.presentation.daemon.request.DeviceTokenRequest;
import com.orchestragent.presentation.daemon.request.RefreshRequest;
import com.orchestragent.presentation.daemon.request.RevokeRequest;
import com.orchestragent.presentation.daemon.response.DeviceAuthorizationResponse;
import com.orchestragent.presentation.daemon.response.TokenPairResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** orchestragent login, token refresh and logout (design D7, D5, D6). No cookie, no CSRF, no session. */
@RestController
class CliSignInController {

    private final IDeviceAuthorizationService devices;
    private final ISessionService sessions;
    private final IMachineService machines;
    private final IUserService users;
    private final String baseUrl;

    CliSignInController(IDeviceAuthorizationService devices, ISessionService sessions, IMachineService machines,
                        IUserService users, @Value("${orchestragent.auth.base-url}") String baseUrl) {
        this.devices = devices;
        this.sessions = sessions;
        this.machines = machines;
        this.users = users;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    }

    @PostMapping("/api/auth/device")
    DeviceAuthorizationResponse start(@Valid @RequestBody DeviceAuthorizationRequest body, HttpServletRequest request) {
        DeviceAuthorization started = devices.start(body.machineId(), body.hostname(), body.os(), body.cliVersion(),
                request.getRemoteAddr());
        String uri = baseUrl + "/device";
        return new DeviceAuthorizationResponse(started.deviceCode(), started.userCode(), uri,
                uri + "?code=" + started.userCode(), started.expiresIn().toSeconds(), started.interval().toSeconds());
    }

    @PostMapping("/api/auth/device/token")
    TokenPairResponse exchange(@Valid @RequestBody DeviceTokenRequest body) {
        MachineLogin login = devices.exchange(body.deviceCode(), body.previousRefreshToken());
        return TokenPairResponse.of(login.tokens(), login.email());
    }

    @PostMapping("/api/auth/token/refresh")
    TokenPairResponse refresh(@Valid @RequestBody RefreshRequest body, HttpServletRequest request) {
        TokenPair pair = sessions.refresh(body.refreshToken(), Audience.MACHINE, request.getRemoteAddr());
        return TokenPairResponse.of(pair, users.me(pair.access().userId()).email());
    }

    @PostMapping("/api/auth/token/revoke")
    ResponseEntity<Void> revoke(@Valid @RequestBody RevokeRequest body) {
        machines.logout(body.refreshToken());
        return ResponseEntity.noContent().build();
    }
}
