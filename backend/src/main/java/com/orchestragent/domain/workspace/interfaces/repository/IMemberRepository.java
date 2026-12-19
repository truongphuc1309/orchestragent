package com.orchestragent.domain.workspace.interfaces.repository;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Who belongs to which workspace. */
public interface IMemberRepository {

    /** Adds the member; false when the person already is one (nothing changes then). */
    boolean insert(Member member);

    Optional<Member> find(WorkspaceId workspaceId, UserId userId);

    List<Member> listByWorkspace(WorkspaceId workspaceId);

    List<Member> listByUser(UserId userId);

    void updateRole(WorkspaceId workspaceId, UserId userId, Role role);

    void delete(WorkspaceId workspaceId, UserId userId);

    void markOpened(WorkspaceId workspaceId, UserId userId, Instant at);
}
