package com.orchestragent.application.issue;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.MoveDirection;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.issue.policy.StatusPolicy;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.transaction.annotation.Transactional;

/**
 * Every change takes the workspace's lock first and reads the statuses after it (design D3), so two changes at once run one
 * after the other and the second sees what the first left.
 */
public class StatusService implements IStatusService {

    private final IStatusRepository statuses;
    private final IWorkspaceAccess access;
    private final Supplier<UUID> ids;

    public StatusService(IStatusRepository statuses, IWorkspaceAccess access, Supplier<UUID> ids) {
        this.statuses = statuses;
        this.access = access;
        this.ids = ids;
    }

    /** Not read only: the first look creates the starting statuses. */
    @Override
    @Transactional
    public List<Status> list(UserId caller, WorkspaceId workspaceId) {
        access.require(workspaceId, caller);
        List<Status> all = ordered(workspaceId);
        return all.isEmpty() ? lockAndList(workspaceId) : all;
    }

    @Override
    @Transactional
    public Status create(UserId caller, WorkspaceId workspaceId, StatusName name, StatusColor color,
                         StatusCategory category) {
        requireManager(caller, workspaceId);
        List<Status> all = lockAndList(workspaceId);
        if (all.size() >= StatusPolicy.MAX_STATUSES) {
            throw IssueFailures.statusLimitReached();
        }
        Status status = new Status(new StatusId(ids.get()), workspaceId, name, color, category, end(all, category));
        requireFreeName(all, status);
        statuses.insert(status);
        return status;
    }

    @Override
    @Transactional
    public Status edit(UserId caller, WorkspaceId workspaceId, StatusId id, Optional<StatusName> name,
                       Optional<StatusColor> color, Optional<StatusCategory> category) {
        requireManager(caller, workspaceId);
        List<Status> all = lockAndList(workspaceId);
        Status before = find(all, id);
        StatusCategory target = category.orElse(before.category());
        boolean moves = target != before.category();
        if (moves) {
            requireAnotherInCategory(all, before);
        }
        Status after = new Status(id, workspaceId, name.orElse(before.name()), color.orElse(before.color()), target,
                moves ? end(all, target) : before.position());
        requireFreeName(all, after);
        statuses.update(after);
        return after;
    }

    @Override
    @Transactional
    public List<Status> move(UserId caller, WorkspaceId workspaceId, StatusId id, MoveDirection direction) {
        requireManager(caller, workspaceId);
        List<Status> all = lockAndList(workspaceId);
        Status status = find(all, id);
        int index = all.indexOf(status) + (direction == MoveDirection.UP ? -1 : 1);
        if (index < 0 || index >= all.size() || all.get(index).category() != status.category()) {
            return all;
        }
        Status neighbour = all.get(index);
        statuses.update(status.at(neighbour.position()));
        statuses.update(neighbour.at(status.position()));
        return ordered(workspaceId);
    }

    @Override
    @Transactional
    public void delete(UserId caller, WorkspaceId workspaceId, StatusId id) {
        requireManager(caller, workspaceId);
        List<Status> all = lockAndList(workspaceId);
        requireAnotherInCategory(all, find(all, id));
        statuses.delete(id);
    }

    private void requireManager(UserId caller, WorkspaceId workspaceId) {
        if (!StatusPolicy.canManage(access.require(workspaceId, caller).role())) {
            throw IssueFailures.statusForbidden();
        }
    }

    /** Every category always keeps a status, so "none" can only mean that the workspace never used them. */
    private List<Status> lockAndList(WorkspaceId workspaceId) {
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

    private Status starting(WorkspaceId workspaceId, String name, StatusColor color, StatusCategory category) {
        return new Status(new StatusId(ids.get()), workspaceId, new StatusName(name), color, category, 0);
    }

    private List<Status> ordered(WorkspaceId workspaceId) {
        return statuses.listByWorkspace(workspaceId).stream().sorted(Status.BOARD_ORDER).toList();
    }

    private static Status find(List<Status> all, StatusId id) {
        return all.stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow(IssueFailures::statusNotFound);
    }

    private static int end(List<Status> all, StatusCategory category) {
        return all.stream().filter(s -> s.category() == category).mapToInt(Status::position).max().orElse(-1) + 1;
    }

    private static void requireFreeName(List<Status> all, Status status) {
        if (all.stream().anyMatch(s -> !s.id().equals(status.id()) && s.name().sameAs(status.name()))) {
            throw IssueFailures.statusNameTaken();
        }
    }

    private static void requireAnotherInCategory(List<Status> all, Status status) {
        if (all.stream().filter(s -> s.category() == status.category()).count() == 1) {
            throw IssueFailures.lastInCategory();
        }
    }
}
