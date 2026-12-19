package com.orchestragent.presentation.web.identity;

import com.orchestragent.domain.identity.interfaces.service.IMachineService;
import com.orchestragent.domain.identity.interfaces.service.IProfileService;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.presentation.web.identity.request.UpdateProfileRequest;
import com.orchestragent.presentation.web.identity.response.MachineResponse;
import com.orchestragent.presentation.web.identity.response.MeResponse;
import java.io.IOException;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/me")
class MeController {

    private final ICurrentUser currentUser;
    private final IUserService users;
    private final IProfileService profiles;
    private final IMachineService machines;

    MeController(ICurrentUser currentUser, IUserService users, IProfileService profiles, IMachineService machines) {
        this.currentUser = currentUser;
        this.users = users;
        this.profiles = profiles;
        this.machines = machines;
    }

    @GetMapping
    MeResponse me() {
        return MeResponse.of(users.me(currentUser.require().userId()));
    }

    @PatchMapping
    MeResponse update(@RequestBody UpdateProfileRequest request) {
        return MeResponse.of(profiles.update(currentUser.require().userId(),
                ProfileChange.of(request.displayName(), request.bio())));
    }

    @PutMapping("/avatar")
    MeResponse changeAvatar(@RequestPart("file") MultipartFile file) throws IOException {
        return MeResponse.of(profiles.changeAvatar(currentUser.require().userId(), file.getBytes()));
    }

    @DeleteMapping("/avatar")
    MeResponse removeAvatar() {
        return MeResponse.of(profiles.removeAvatar(currentUser.require().userId()));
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
