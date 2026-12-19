package com.orchestragent.presentation.web.workspace;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.presentation.web.workspace.request.ChangeRoleRequest;
import com.orchestragent.presentation.web.workspace.response.MemberResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workspaces/{id}")
class MemberController {

    private final ICurrentUser currentUser;
    private final IMemberService members;
    private final IUserService users;

    MemberController(ICurrentUser currentUser, IMemberService members, IUserService users) {
        this.currentUser = currentUser;
        this.members = members;
        this.users = users;
    }

    private UserId me() {
        return currentUser.require().userId();
    }

    @GetMapping("/members")
    List<MemberResponse> list(@PathVariable UUID id) {
        List<Member> all = members.list(me(), new WorkspaceId(id));
        Map<UserId, User> byId = users.findAll(all.stream().map(Member::userId).toList()).stream()
                .collect(Collectors.toMap(User::id, Function.identity()));
        return all.stream().map(m -> MemberResponse.of(m, byId.get(m.userId()))).toList();
    }

    @PatchMapping("/members/{userId}")
    MemberResponse changeRole(@PathVariable UUID id, @PathVariable UUID userId, @RequestBody ChangeRoleRequest request) {
        Member changed = members.changeRole(me(), new WorkspaceId(id), new UserId(userId), Role.of(request.role()));
        return MemberResponse.of(changed, users.findAll(List.of(changed.userId())).stream().findFirst().orElse(null));
    }

    @DeleteMapping("/members/{userId}")
    ResponseEntity<Void> remove(@PathVariable UUID id, @PathVariable UUID userId) {
        members.remove(me(), new WorkspaceId(id), new UserId(userId));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/leave")
    ResponseEntity<Void> leave(@PathVariable UUID id) {
        members.leave(me(), new WorkspaceId(id));
        return ResponseEntity.noContent().build();
    }
}
