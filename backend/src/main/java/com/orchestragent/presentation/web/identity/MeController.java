package com.orchestragent.presentation.web.identity;

import com.orchestragent.domain.identity.interfaces.service.IMachineService;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.presentation.web.identity.response.MachineResponse;
import com.orchestragent.presentation.web.identity.response.MeResponse;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
class MeController {

    private final ICurrentUser currentUser;
    private final IUserService users;
    private final IMachineService machines;

    MeController(ICurrentUser currentUser, IUserService users, IMachineService machines) {
        this.currentUser = currentUser;
        this.users = users;
        this.machines = machines;
    }

    @GetMapping
    MeResponse me() {
        return MeResponse.of(users.me(currentUser.require().userId()));
    }

    @GetMapping("/machines")
    List<MachineResponse> machines() {
        return machines.list(currentUser.require().userId()).stream().map(MachineResponse::of).toList();
    }

    @DeleteMapping("/machines/{id}")
    ResponseEntity<Void> disconnect(@PathVariable UUID id) {
        machines.disconnect(currentUser.require().userId(), id);
        return ResponseEntity.noContent().build();
    }
}
