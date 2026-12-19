package com.orchestragent.presentation.daemon;

import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.service.IMachineService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.presentation.daemon.response.DaemonMeResponse;
import com.orchestragent.presentation.daemon.response.MachineResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** orchestragent whoami. */
@RestController
class DaemonMeController {

    private final ICurrentUser currentUser;
    private final IMachineService machines;

    DaemonMeController(ICurrentUser currentUser, IMachineService machines) {
        this.currentUser = currentUser;
        this.machines = machines;
    }

    @GetMapping("/api/daemon/me")
    DaemonMeResponse me() {
        ICurrentUser.Caller caller = currentUser.require();
        var whoami = machines.whoami(caller.userId(), caller.machine().orElseThrow(AuthFailures::unauthenticated));
        var m = whoami.machine();
        return new DaemonMeResponse(whoami.user().id().value(), whoami.user().email(), whoami.user().displayName(),
                new MachineResponse(m.id(), m.machineId(), m.hostname(), m.os(), m.cliVersion(), m.connectedAt(),
                        m.lastSeenAt()));
    }
}
