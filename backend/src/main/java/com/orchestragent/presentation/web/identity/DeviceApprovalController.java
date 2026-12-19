package com.orchestragent.presentation.web.identity;

import com.orchestragent.domain.identity.interfaces.service.IDeviceAuthorizationService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.presentation.web.identity.response.DeviceRequestResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The /device page: a signed-in person looks at a connection request, then approves or denies it. */
@RestController
@RequestMapping("/api/auth/device/{userCode}")
class DeviceApprovalController {

    private final IDeviceAuthorizationService devices;
    private final ICurrentUser currentUser;

    DeviceApprovalController(IDeviceAuthorizationService devices, ICurrentUser currentUser) {
        this.devices = devices;
        this.currentUser = currentUser;
    }

    @GetMapping
    DeviceRequestResponse details(@PathVariable String userCode) {
        return DeviceRequestResponse.of(devices.details(userCode, currentUser.require().userId()));
    }

    @PostMapping("/approve")
    ResponseEntity<Void> approve(@PathVariable String userCode) {
        devices.approve(userCode, currentUser.require().userId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/deny")
    ResponseEntity<Void> deny(@PathVariable String userCode) {
        devices.deny(userCode, currentUser.require().userId());
        return ResponseEntity.noContent().build();
    }
}
