package com.orchestragent.domain.workspace.interfaces.service;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;

/**
 * The membership check every workspace request goes through first, in this area and in the later ones. Read on every
 * call, never cached, so a removed member loses access at once.
 */
public interface IWorkspaceAccess {

    /**
     * The caller's membership. A workspace that does not exist and one the caller is not a member of both throw the
     * same {@code workspace.not_found}: outsiders cannot tell that a workspace exists.
     */
    Member require(WorkspaceId workspaceId, UserId userId);
}
