package com.orchestragent.domain.issue.interfaces.repository;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;

public interface IStatusRepository {

    /**
     * Makes every other change of this workspace's statuses wait until the transaction ends. Needs a transaction. Read the
     * statuses after it, never before: the rules are about all of them together.
     */
    void lock(WorkspaceId workspaceId);

    /** In no particular order. */
    List<Status> listByWorkspace(WorkspaceId workspaceId);

    /** Throws {@code status.name_taken} when the name is in use. */
    void insert(Status status);

    /** Writes name, colour, category and position. Throws {@code status.name_taken} when the name is in use. */
    void update(Status status);

    /**
     * Makes new issues in this status wait until the transaction ends, so that they are either counted now or refused when
     * the status is gone. Needs a transaction.
     */
    void lockForDelete(StatusId id);

    void delete(StatusId id);
}
