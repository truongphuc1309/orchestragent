package com.orchestragent.domain.workspace.interfaces.repository;

import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Workspaces. Name and picture each have their own writer, so neither undoes the other. */
public interface IWorkspaceRepository {

    /** Throws {@code workspace.key_taken} when the key is in use, ignoring case, also by a workspace saved at once. */
    void insert(Workspace workspace);

    Optional<Workspace> findById(WorkspaceId id);

    List<Workspace> findAllById(Collection<WorkspaceId> ids);

    /**
     * Locks the workspace's row until the transaction ends, so changes to its members run one after the other.
     * Needs a transaction; empty when there is no such workspace.
     */
    Optional<Workspace> lock(WorkspaceId id);

    void rename(WorkspaceId id, WorkspaceName name);

    /** Sets or clears the picture and returns the one it replaced. Two changes at once return two different ones. */
    Optional<Avatar> replaceAvatar(WorkspaceId id, Optional<Avatar> avatar);
}
