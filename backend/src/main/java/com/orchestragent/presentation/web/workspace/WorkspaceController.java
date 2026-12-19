package com.orchestragent.presentation.web.workspace;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.AvatarFile;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceService;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceOverview;
import com.orchestragent.presentation.web.workspace.request.CreateWorkspaceRequest;
import com.orchestragent.presentation.web.workspace.request.RenameWorkspaceRequest;
import com.orchestragent.presentation.web.workspace.response.OverviewResponse;
import com.orchestragent.presentation.web.workspace.response.PersonResponse;
import com.orchestragent.presentation.web.workspace.response.WorkspaceResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Workspaces of the signed-in person. Every call on one workspace answers 404 to non-members (design D3). */
@RestController
@RequestMapping("/api/workspaces")
class WorkspaceController {

    private static final CacheControl FOR_GOOD = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable();

    private final ICurrentUser currentUser;
    private final IWorkspaceService workspaces;
    private final IUserService users;

    WorkspaceController(ICurrentUser currentUser, IWorkspaceService workspaces, IUserService users) {
        this.currentUser = currentUser;
        this.workspaces = workspaces;
        this.users = users;
    }

    private UserId me() {
        return currentUser.require().userId();
    }

    @GetMapping
    List<WorkspaceResponse> mine() {
        return workspaces.mine(me()).stream().map(WorkspaceResponse::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    WorkspaceResponse create(@RequestBody CreateWorkspaceRequest request) {
        return WorkspaceResponse.of(workspaces.create(me(), new WorkspaceName(request.name()),
                new WorkspaceKey(request.key())));
    }

    @PatchMapping("/{id}")
    WorkspaceResponse rename(@PathVariable UUID id, @RequestBody RenameWorkspaceRequest request) {
        return WorkspaceResponse.of(workspaces.rename(me(), new WorkspaceId(id), new WorkspaceName(request.name())));
    }

    @PutMapping("/{id}/avatar")
    WorkspaceResponse changeAvatar(@PathVariable UUID id, @RequestPart("file") MultipartFile file) throws IOException {
        return WorkspaceResponse.of(workspaces.changeAvatar(me(), new WorkspaceId(id), file.getBytes()));
    }

    @DeleteMapping("/{id}/avatar")
    WorkspaceResponse removeAvatar(@PathVariable UUID id) {
        return WorkspaceResponse.of(workspaces.removeAvatar(me(), new WorkspaceId(id)));
    }

    /** Same answer headers as people's pictures: the checked type, no sniffing, nothing runs. */
    @GetMapping("/{id}/avatar/{avatarId}")
    ResponseEntity<byte[]> avatar(@PathVariable UUID id, @PathVariable UUID avatarId) {
        AvatarFile file = workspaces.avatar(me(), new WorkspaceId(id), avatarId);
        return ResponseEntity.ok()
                .cacheControl(FOR_GOOD)
                .contentType(MediaType.parseMediaType(file.type().mediaType()))
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .body(file.content());
    }

    @PostMapping("/{id}/opened")
    ResponseEntity<Void> opened(@PathVariable UUID id) {
        workspaces.opened(me(), new WorkspaceId(id));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/overview")
    OverviewResponse overview(@PathVariable UUID id) {
        WorkspaceOverview o = workspaces.overview(me(), new WorkspaceId(id));
        Map<UserId, User> byId = users.findAll(o.owners()).stream()
                .collect(Collectors.toMap(User::id, Function.identity()));
        List<PersonResponse> owners = o.owners().stream().filter(byId::containsKey)
                .map(ownerId -> PersonResponse.of(byId.get(ownerId))).toList();
        return new OverviewResponse(o.members(), o.pendingInvitations(), o.projects(), o.archivedProjects(),
                o.openIssues(), o.agents(), o.machinesOnline(), owners);
    }
}
