package com.orchestragent.domain.workspace.interfaces.service;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;

/**
 * Members of a workspace. Changes follow {@code MemberPolicy}, and none may leave a workspace without an owner, also
 * when two run at the same moment.
 */
public interface IMemberService {

    /** Every member, owners first, then admins, then members, each by join date. */
    List<Member> list(UserId caller, WorkspaceId workspaceId);

    Member changeRole(UserId caller, WorkspaceId workspaceId, UserId target, Role role);

    void remove(UserId caller, WorkspaceId workspaceId, UserId target);

    void leave(UserId caller, WorkspaceId workspaceId);
}
