package com.orchestragent.issue.application;

import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusId;
import com.orchestragent.issue.domain.StatusRepository;
import com.orchestragent.shared.error.ValidationException;
import java.time.Clock;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Where the use cases ask about the statuses of a workspace. A workspace starts with no statuses stored: the
 * first call that needs them ({@link #all}) creates To do, In Progress and Done. That is why those calls need a
 * writable transaction, while {@link #existing} only reads and is for views of issues, which can only exist
 * once the statuses do.
 */
@Component
class Workflow {

    private final StatusRepository statuses;
    private final Clock clock;

    Workflow(StatusRepository statuses, Clock clock) {
        this.statuses = statuses;
        this.clock = clock;
    }

    /** The statuses in board order, created first when the workspace has none yet. */
    List<Status> all(UUID workspaceId) {
        List<Status> found = statuses.findAll(workspaceId);
        if (!found.isEmpty()) {
            return found;
        }
        statuses.insertIfAbsent(Status.defaults(workspaceId, clock.instant()));
        return statuses.findAll(workspaceId);
    }

    /** The statuses in board order, as stored (read only: never creates the starting statuses). */
    Map<UUID, Status> existing(UUID workspaceId) {
        Map<UUID, Status> byId = new HashMap<>();
        statuses.findAll(workspaceId).forEach(status -> byId.put(status.id().value(), status));
        return byId;
    }

    /** The status with this ID in this workspace; a status of another workspace does not exist. */
    Status require(UUID workspaceId, UUID statusId) {
        if (statusId == null) {
            throw new ValidationException("issue.invalid_status", "Choose a status");
        }
        return statuses.find(workspaceId, new StatusId(statusId))
                .orElseThrow(() -> new ValidationException(
                        "issue.invalid_status", "The status does not exist in this workspace"));
    }

    /**
     * The first status of the category on the board. A workspace always keeps one of each category, so this
     * only fails when that rule was broken.
     */
    Status first(UUID workspaceId, StatusCategory category) {
        return all(workspaceId).stream()
                .filter(status -> status.category() == category)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(
                        "Workspace " + workspaceId + " has no status of category " + category));
    }
}
