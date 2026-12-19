package com.orchestragent.domain.workspace.interfaces.service;

import com.orchestragent.domain.shared.valueobject.AvatarFile;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.Membership;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceOverview;
import java.util.List;
import java.util.UUID;

/** Workspaces themselves. Every call but {@link #create} and {@link #mine} needs the caller to be a member. */
public interface IWorkspaceService {

    /** The caller's workspaces, the one opened last first, then by the date they joined (newest first). */
    List<Membership> mine(UserId caller);

    /** A new workspace whose only owner is the caller; it counts as opened now. */
    Membership create(UserId caller, WorkspaceName name, WorkspaceKey key);

    Membership rename(UserId caller, WorkspaceId id, WorkspaceName name);

    /** Checks and stores the picture; it replaces the old one at once. Owners and admins. */
    Membership changeAvatar(UserId caller, WorkspaceId id, byte[] content);

    Membership removeAvatar(UserId caller, WorkspaceId id);

    /** The current picture, for members only; any other ID, also of an old picture, is not found. */
    AvatarFile avatar(UserId caller, WorkspaceId id, UUID avatarId);

    /** Remembers that the caller opened this workspace now, for the next sign-in. */
    void opened(UserId caller, WorkspaceId id);

    WorkspaceOverview overview(UserId caller, WorkspaceId id);
}
