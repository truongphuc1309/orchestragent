package com.orchestragent.presentation.daemon;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceService;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceOverview;
import com.orchestragent.presentation.daemon.response.WorkspaceMemberResponse;
import com.orchestragent.presentation.daemon.response.WorkspaceOverviewResponse;
import com.orchestragent.presentation.daemon.response.WorkspaceOwnerResponse;
import com.orchestragent.presentation.daemon.response.WorkspaceResponse;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * orchestragent workspace list, view and members. Read only on purpose: workspaces, members and invitations are changed in the
 * web app only, so a machine's credentials cannot change them.
 */
@RestController
@RequestMapping("/api/daemon/workspaces")
class DaemonWorkspaceController {

    private final ICurrentUser currentUser;
    private final IWorkspaceService workspaces;
    private final IMemberService members;
    private final IUserService users;

    DaemonWorkspaceController(ICurrentUser currentUser, IWorkspaceService workspaces, IMemberService members,
                              IUserService users) {
        this.currentUser = currentUser;
        this.workspaces = workspaces;
        this.members = members;
        this.users = users;
    }

    @GetMapping
    List<WorkspaceResponse> mine() {
        return workspaces.mine(me()).stream().map(WorkspaceResponse::of).toList();
    }

    @GetMapping("/{id}/overview")
    WorkspaceOverviewResponse overview(@PathVariable UUID id) {
        WorkspaceOverview o = workspaces.overview(me(), new WorkspaceId(id));
        Map<UserId, User> byId = people(o.owners());
        List<WorkspaceOwnerResponse> owners = o.owners().stream().filter(byId::containsKey).map(byId::get)
                .map(u -> new WorkspaceOwnerResponse(u.id().value(), u.displayName())).toList();
        return new WorkspaceOverviewResponse(o.members(), o.pendingInvitations(), o.projects(), o.openIssues(),
                o.agents(), o.machinesOnline(), owners);
    }

    @GetMapping("/{id}/members")
    List<WorkspaceMemberResponse> members(@PathVariable UUID id) {
        List<Member> all = members.list(me(), new WorkspaceId(id));
        Map<UserId, User> byId = people(all.stream().map(Member::userId).toList());
        return all.stream().map(m -> WorkspaceMemberResponse.of(m, byId.get(m.userId()))).toList();
    }

    private Map<UserId, User> people(Collection<UserId> ids) {
        return users.findAll(ids).stream().collect(Collectors.toMap(User::id, Function.identity()));
    }

    private UserId me() {
        return currentUser.require().userId();
    }
}
