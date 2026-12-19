package com.orchestragent.presentation.web.workspace;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.service.IInvitationService;
import com.orchestragent.domain.workspace.valueobject.InvitationView;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.NewInvitation;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.presentation.web.workspace.request.InvitationItemRequest;
import com.orchestragent.presentation.web.workspace.request.InviteRequest;
import com.orchestragent.presentation.web.workspace.response.InvitationPageResponse;
import com.orchestragent.presentation.web.workspace.response.InvitationResponse;
import com.orchestragent.presentation.web.workspace.response.WorkspaceResponse;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Invitations: managed in a workspace by owners and admins, seen and joined by the invited person. */
@RestController
class InvitationController {

    private final ICurrentUser currentUser;
    private final IInvitationService invitations;
    private final IUserService users;
    private final Clock clock;

    InvitationController(ICurrentUser currentUser, IInvitationService invitations, IUserService users, Clock clock) {
        this.currentUser = currentUser;
        this.invitations = invitations;
        this.users = users;
        this.clock = clock;
    }

    private UserId me() {
        return currentUser.require().userId();
    }

    @GetMapping("/api/workspaces/{id}/invitations")
    List<InvitationResponse> pending(@PathVariable UUID id) {
        return invitations.pending(me(), new WorkspaceId(id)).stream()
                .map(i -> InvitationResponse.of(i, clock.instant())).toList();
    }

    @PostMapping("/api/workspaces/{id}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    List<InvitationResponse> invite(@PathVariable UUID id, @RequestBody InviteRequest request) {
        List<InvitationItemRequest> items = request.invitations() == null ? List.of() : request.invitations();
        List<NewInvitation> wanted = items.stream()
                .map(item -> new NewInvitation(new InvitedEmail(item.email()), Role.of(item.role()))).toList();
        return invitations.invite(me(), new WorkspaceId(id), wanted).stream()
                .map(i -> InvitationResponse.of(i, clock.instant())).toList();
    }

    @PostMapping("/api/workspaces/{id}/invitations/{invitationId}/resend")
    InvitationResponse resend(@PathVariable UUID id, @PathVariable UUID invitationId) {
        return InvitationResponse.of(invitations.resend(me(), new WorkspaceId(id), invitationId), clock.instant());
    }

    @DeleteMapping("/api/workspaces/{id}/invitations/{invitationId}")
    ResponseEntity<Void> revoke(@PathVariable UUID id, @PathVariable UUID invitationId) {
        invitations.revoke(me(), new WorkspaceId(id), invitationId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/me/invitations")
    List<InvitationPageResponse> mine() {
        UserId me = me();
        return page(invitations.mine(me), users.me(me));
    }

    @GetMapping("/api/invitations/{invitationId}")
    InvitationPageResponse view(@PathVariable UUID invitationId) {
        UserId me = me();
        return page(List.of(invitations.view(me, invitationId)), users.me(me)).getFirst();
    }

    @PostMapping("/api/invitations/{invitationId}/accept")
    WorkspaceResponse accept(@PathVariable UUID invitationId) {
        return WorkspaceResponse.of(invitations.accept(me(), invitationId));
    }

    private List<InvitationPageResponse> page(List<InvitationView> views, User me) {
        Map<UserId, User> inviters = users.findAll(views.stream().map(v -> v.invitation().invitedBy()).toList())
                .stream().collect(Collectors.toMap(User::id, Function.identity()));
        return views.stream().map(v -> InvitationPageResponse.of(v,
                inviters.containsKey(v.invitation().invitedBy()) ? inviters.get(v.invitation().invitedBy()).displayName()
                        : "Someone", me.email())).toList();
    }
}
