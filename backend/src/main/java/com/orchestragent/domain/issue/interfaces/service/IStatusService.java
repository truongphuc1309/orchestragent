package com.orchestragent.domain.issue.interfaces.service;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.MoveDirection;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;
import java.util.Optional;

/** Statuses of a workspace. Outsiders get {@code workspace.not_found}; changes by a plain member {@code status.forbidden}. */
public interface IStatusService {

    /** In the order of the board. Creates the three starting statuses when the workspace has none yet. */
    List<Status> list(UserId caller, WorkspaceId workspaceId);

    /** Last in its category. */
    Status create(UserId caller, WorkspaceId workspaceId, StatusName name, StatusColor color, StatusCategory category);

    /** Changes what is given; a status that changes category becomes the last one there. */
    Status edit(UserId caller, WorkspaceId workspaceId, StatusId id, Optional<StatusName> name,
                Optional<StatusColor> color, Optional<StatusCategory> category);

    /** One place inside its category; at the edge nothing changes. Returns every status in the new order. */
    List<Status> move(UserId caller, WorkspaceId workspaceId, StatusId id, MoveDirection direction);

    void delete(UserId caller, WorkspaceId workspaceId, StatusId id);
}
