package com.orchestragent.issue.application;

import com.orchestragent.issue.application.Views.StatusView;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.issue.domain.StatusId;
import com.orchestragent.issue.domain.StatusRepository;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The statuses of a workspace: any member reads them, admins and owners add, edit, reorder and delete them.
 * Every workspace keeps at least one status of each {@link StatusCategory}, because the workflow (an agent
 * starting work, a review being approved or sent back) moves issues to "the first status of a category". A
 * status that still has issues can only be deleted by moving them to another status.
 *
 * <p>These calls may create the starting statuses of a workspace (see {@link Workflow}), so none of them is
 * read only.
 */
@Service
public class StatusService {

    /** Most statuses a workspace may have: more columns than this stop being a board. */
    public static final int MAX_STATUSES = 20;

    private final StatusRepository statuses;
    private final IssueRepository issues;
    private final WorkspaceAccess access;
    private final Workflow workflow;
    private final IssueEvents events;
    private final Clock clock;

    StatusService(
            StatusRepository statuses,
            IssueRepository issues,
            WorkspaceAccess access,
            Workflow workflow,
            IssueEvents events,
            Clock clock) {
        this.statuses = statuses;
        this.issues = issues;
        this.access = access;
        this.workflow = workflow;
        this.events = events;
        this.clock = clock;
    }

    /** What an admin fills in when adding a status. */
    public record CreateStatus(String name, StatusColor color, StatusCategory category) {
    }

    /** Fields to change; null means "leave as it is". */
    public record UpdateStatus(String name, StatusColor color, StatusCategory category) {
    }

    @Transactional
    public List<StatusView> list(UUID userId, UUID workspaceId) {
        access.requireMember(workspaceId, userId);
        return views(workspaceId, workflow.all(workspaceId));
    }

    @Transactional
    public StatusView create(UUID userId, UUID workspaceId, CreateStatus command) {
        access.requireRole(workspaceId, userId, WorkspaceRole.ADMIN);
        List<Status> current = workflow.all(workspaceId);
        String name = Status.validName(command.name());
        require(command.color() != null, "status.invalid_color", "Choose a colour");
        require(command.category() != null, "status.invalid_category", "Choose a category");
        if (current.size() >= MAX_STATUSES) {
            throw new ConflictException(
                    "status.limit_reached", "A workspace can have at most " + MAX_STATUSES + " statuses");
        }
        requireNameFree(workspaceId, name, null);

        Status status = Status.create(
                workspaceId, name, command.color(), command.category(), current.size() + 1, clock.instant());
        statuses.save(status);
        events.statusChanged(workspaceId, status.id().value());
        return view(status, 0);
    }

    @Transactional
    public StatusView update(UUID userId, UUID workspaceId, UUID statusId, UpdateStatus command) {
        access.requireRole(workspaceId, userId, WorkspaceRole.ADMIN);
        List<Status> current = workflow.all(workspaceId);
        Status status = load(workspaceId, statusId);
        Instant now = clock.instant();

        // Everything is checked before anything changes, so a refused edit leaves the status as it was.
        String name = command.name() == null ? null : Status.validName(command.name());
        if (name != null) {
            requireNameFree(workspaceId, name, status.id());
        }
        boolean changesCategory = command.category() != null && command.category() != status.category();
        if (changesCategory) {
            requireAnotherIn(current, status);
        }

        boolean changed = false;
        if (name != null) {
            changed |= status.rename(name, now);
        }
        if (changesCategory) {
            changed |= status.changeCategory(command.category(), now);
        }
        if (command.color() != null) {
            changed |= status.recolor(command.color(), now);
        }

        if (changed) {
            statuses.save(status);
            events.statusChanged(workspaceId, status.id().value());
        }
        return view(status, issues.countByStatus(workspaceId).getOrDefault(status.id().value(), 0L));
    }

    /**
     * Deletes a status. When it has issues, {@code moveIssuesTo} says which status they go to (at the bottom of
     * that column, in their old order); without it the call is refused rather than guessing. The issues are
     * not announced one by one: the status event tells browsers to fetch the issues again.
     */
    @Transactional
    public void delete(UUID userId, UUID workspaceId, UUID statusId, UUID moveIssuesTo) {
        access.requireRole(workspaceId, userId, WorkspaceRole.ADMIN);
        List<Status> current = workflow.all(workspaceId);
        Status status = load(workspaceId, statusId);
        requireAnotherIn(current, status);

        long count = issues.countByStatus(workspaceId).getOrDefault(status.id().value(), 0L);
        if (count > 0) {
            if (moveIssuesTo == null) {
                throw new ConflictException(
                        "status.in_use", "This status has " + count + " issues. Choose a status to move them to.");
            }
            if (moveIssuesTo.equals(statusId)) {
                throw new ValidationException(
                        "status.invalid_move_target", "The issues must move to a different status");
            }
            Status target = statuses.find(workspaceId, new StatusId(moveIssuesTo))
                    .orElseThrow(() -> new ValidationException(
                            "status.invalid_move_target", "The status to move the issues to does not exist"));
            issues.moveAll(workspaceId, status.id(), target.id());
        }

        statuses.delete(status);
        Instant now = clock.instant();
        int place = 1;
        for (Status remaining : current) {
            if (remaining.id().equals(status.id())) {
                continue;
            }
            if (remaining.placeAt(place, now)) {
                statuses.save(remaining);
            }
            place++;
        }
        events.statusChanged(workspaceId, status.id().value());
    }

    /** Puts the statuses in the given order. {@code ids} must name every status of the workspace exactly once. */
    @Transactional
    public List<StatusView> reorder(UUID userId, UUID workspaceId, List<UUID> ids) {
        access.requireRole(workspaceId, userId, WorkspaceRole.ADMIN);
        List<Status> current = workflow.all(workspaceId);
        Set<UUID> known = new HashSet<>();
        current.forEach(status -> known.add(status.id().value()));
        if (ids == null || ids.size() != current.size() || !known.equals(new HashSet<>(ids))) {
            throw new ValidationException(
                    "status.invalid_order", "The order must list every status of the workspace exactly once");
        }

        Map<UUID, Status> byId = new HashMap<>();
        current.forEach(status -> byId.put(status.id().value(), status));
        Instant now = clock.instant();
        UUID firstChanged = null;
        for (int index = 0; index < ids.size(); index++) {
            Status status = byId.get(ids.get(index));
            if (status.placeAt(index + 1, now)) {
                statuses.save(status);
                if (firstChanged == null) {
                    firstChanged = status.id().value();
                }
            }
        }
        if (firstChanged != null) {
            events.statusChanged(workspaceId, firstChanged);
        }
        List<Status> ordered = new ArrayList<>();
        ids.forEach(id -> ordered.add(byId.get(id)));
        return views(workspaceId, ordered);
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private Status load(UUID workspaceId, UUID statusId) {
        return statuses.find(workspaceId, new StatusId(statusId))
                .orElseThrow(() -> new NotFoundException("status.not_found", "Status not found"));
    }

    private void requireNameFree(UUID workspaceId, String name, StatusId except) {
        if (statuses.nameExists(workspaceId, name, except)) {
            throw new ConflictException("status.name_taken", "Another status of this workspace is already called " + name);
        }
    }

    /** The category of {@code status} must keep another status once it is gone (deleted or moved elsewhere). */
    private static void requireAnotherIn(List<Status> current, Status status) {
        boolean another = current.stream()
                .anyMatch(other -> !other.id().equals(status.id()) && other.category() == status.category());
        if (!another) {
            throw new ConflictException(
                    "status.last_in_category",
                    "A workspace needs at least one status in each category, and this is the last one in "
                            + status.category().code());
        }
    }

    private static void require(boolean condition, String code, String message) {
        if (!condition) {
            throw new ValidationException(code, message);
        }
    }

    private List<StatusView> views(UUID workspaceId, List<Status> ordered) {
        Map<UUID, Long> counts = issues.countByStatus(workspaceId);
        return ordered.stream()
                .map(status -> view(status, counts.getOrDefault(status.id().value(), 0L)))
                .toList();
    }

    private static StatusView view(Status status, long issueCount) {
        return new StatusView(
                status.id().value(), status.name(), status.color(), status.category(), status.position(), issueCount);
    }
}
