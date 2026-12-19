package com.orchestragent.application.issue;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * The statuses of a workspace in the order of the board, created on first use. Every category always keeps a status, so
 * "none" can only mean that the workspace never used them.
 */
class WorkspaceStatuses {

    private final IStatusRepository statuses;
    private final Supplier<UUID> ids;

    WorkspaceStatuses(IStatusRepository statuses, Supplier<UUID> ids) {
        this.statuses = statuses;
        this.ids = ids;
    }

    /** Needs a transaction that may write: the first look creates the starting statuses. */
    List<Status> all(WorkspaceId workspaceId) {
        List<Status> all = ordered(workspaceId);
        return all.isEmpty() ? lockAndList(workspaceId) : all;
    }

    /** Makes other changes of these statuses wait until the transaction ends, then reads them. */
    List<Status> lockAndList(WorkspaceId workspaceId) {
        statuses.lock(workspaceId);
        List<Status> all = ordered(workspaceId);
        if (!all.isEmpty()) {
            return all;
        }
        statuses.insert(starting(workspaceId, "To do", StatusColor.GREY, StatusCategory.TODO));
        statuses.insert(starting(workspaceId, "In Progress", StatusColor.BLUE, StatusCategory.IN_PROGRESS));
        statuses.insert(starting(workspaceId, "Done", StatusColor.GREEN, StatusCategory.DONE));
        return ordered(workspaceId);
    }

    List<Status> ordered(WorkspaceId workspaceId) {
        return statuses.listByWorkspace(workspaceId).stream().sorted(Status.BOARD_ORDER).toList();
    }

    private Status starting(WorkspaceId workspaceId, String name, StatusColor color, StatusCategory category) {
        return new Status(new StatusId(ids.get()), workspaceId, new StatusName(name), color, category, 0);
    }
}
