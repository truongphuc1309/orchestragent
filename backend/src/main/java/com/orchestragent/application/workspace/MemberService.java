package com.orchestragent.application.workspace;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.policy.MemberPolicy;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.Comparator;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;

/**
 * Role changes, removals and leaving lock the workspace row first (design D4): two changes at once run one after the
 * other, and the second sees the owners the first left.
 */
public class MemberService implements IMemberService {

    static final Comparator<Member> LIST_ORDER = Comparator.comparing(Member::role).thenComparing(Member::joinedAt);

    private final IWorkspaceRepository workspaces;
    private final IMemberRepository members;
    private final IWorkspaceAccess access;

    public MemberService(IWorkspaceRepository workspaces, IMemberRepository members, IWorkspaceAccess access) {
        this.workspaces = workspaces;
        this.members = members;
        this.access = access;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Member> list(UserId caller, WorkspaceId workspaceId) {
        access.require(workspaceId, caller);
        return members.listByWorkspace(workspaceId).stream().sorted(LIST_ORDER).toList();
    }

    @Override
    @Transactional
    public Member changeRole(UserId caller, WorkspaceId workspaceId, UserId target, Role role) {
        lock(workspaceId);
        Member me = access.require(workspaceId, caller);
        Member them = members.find(workspaceId, target).orElseThrow(WorkspaceFailures::memberNotFound);
        if (!MemberPolicy.canChangeRole(me.role(), them.role(), role)) {
            throw WorkspaceFailures.forbidden();
        }
        if (them.role() == Role.OWNER && role != Role.OWNER && owners(workspaceId) == 1) {
            throw WorkspaceFailures.lastOwner();
        }
        members.updateRole(workspaceId, target, role);
        return members.find(workspaceId, target).orElseThrow();
    }

    @Override
    @Transactional
    public void remove(UserId caller, WorkspaceId workspaceId, UserId target) {
        lock(workspaceId);
        Member me = access.require(workspaceId, caller);
        if (caller.equals(target)) {
            throw WorkspaceFailures.useLeave();
        }
        Member them = members.find(workspaceId, target).orElseThrow(WorkspaceFailures::memberNotFound);
        if (!MemberPolicy.canRemove(me.role(), them.role())) {
            throw WorkspaceFailures.forbidden();
        }
        // No last-owner check here: only an owner removes an owner, never themselves, and under the lock the caller is
        // still an owner, so one owner always stays.
        members.delete(workspaceId, target);
    }

    @Override
    @Transactional
    public void leave(UserId caller, WorkspaceId workspaceId) {
        lock(workspaceId);
        Member me = access.require(workspaceId, caller);
        if (me.role() == Role.OWNER && owners(workspaceId) == 1) {
            throw WorkspaceFailures.lastOwner();
        }
        members.delete(workspaceId, caller);
    }

    private void lock(WorkspaceId workspaceId) {
        workspaces.lock(workspaceId).orElseThrow(WorkspaceFailures::notFound);
    }

    private long owners(WorkspaceId workspaceId) {
        return members.listByWorkspace(workspaceId).stream().filter(m -> m.role() == Role.OWNER).count();
    }
}
