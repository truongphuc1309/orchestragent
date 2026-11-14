package com.orchestragent.issue.application;

import com.orchestragent.issue.application.ActorNames.Lookup;
import com.orchestragent.issue.application.Views.IssuePageView;
import com.orchestragent.issue.application.Views.IssueView;
import com.orchestragent.issue.application.Views.StatusRef;
import com.orchestragent.issue.application.port.AgentDirectory;
import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueFilter;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueKey;
import com.orchestragent.issue.domain.IssueList;
import com.orchestragent.issue.domain.IssueNumbers;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Positions;
import com.orchestragent.issue.domain.Priority;
import com.orchestragent.issue.domain.Project;
import com.orchestragent.issue.domain.ProjectId;
import com.orchestragent.issue.domain.ProjectRepository;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusId;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creating, editing, ordering and deleting issues. Every method first checks that the caller belongs to the
 * workspace (a non-member gets "not found"), and every query is limited to that workspace. An issue is created
 * in an active project of the workspace and is numbered in that project ({@code WEB-1}, {@code WEB-2}...).
 *
 * <p>Board order ({@code position}) is kept per workspace and status, across projects: the board of one project
 * shows a filtered part of each column, and placing an issue between two neighbours of that view keeps it
 * between them in the full column too.
 */
@Service
public class IssueService {

    /** Most issues one list call returns, whatever the caller asks for. */
    public static final int MAX_LIST_LIMIT = 1000;

    private final IssueRepository issues;
    private final ProjectRepository projects;
    private final IssueNumbers numbers;
    private final WorkspaceAccess access;
    private final AgentDirectory agents;
    private final ActorNames names;
    private final Workflow workflow;
    private final IssueEvents events;
    private final Clock clock;

    IssueService(
            IssueRepository issues,
            ProjectRepository projects,
            IssueNumbers numbers,
            WorkspaceAccess access,
            AgentDirectory agents,
            ActorNames names,
            Workflow workflow,
            IssueEvents events,
            Clock clock) {
        this.issues = issues;
        this.projects = projects;
        this.numbers = numbers;
        this.access = access;
        this.agents = agents;
        this.names = names;
        this.workflow = workflow;
        this.events = events;
        this.clock = clock;
    }

    /** What to put in a new issue. The project is required; null status and priority mean the defaults (the first to-do status, none). */
    public record CreateIssue(
            UUID projectId, String title, String description, UUID statusId, Priority priority, Actor assignee) {
    }

    /** Fields to change; null means "leave as it is". The assignee has its own call. */
    public record UpdateIssue(String title, String description, UUID statusId, Priority priority) {
    }

    @Transactional
    public IssueView create(UUID userId, UUID workspaceId, CreateIssue command) {
        access.requireMember(workspaceId, userId);
        Status status = command.statusId() == null
                ? workflow.first(workspaceId, StatusCategory.TODO)
                : workflow.require(workspaceId, command.statusId());
        Priority priority = command.priority() == null ? Priority.NONE : command.priority();
        // Everything is checked before a number is taken, so a refused issue leaves no gap in the numbering.
        Project project = activeProject(workspaceId, command.projectId());
        Issue.validTitle(command.title());
        Issue.validDescription(command.description());
        requireAssignable(workspaceId, command.assignee());

        Issue issue = Issue.create(
                project,
                numbers.next(workspaceId, project.id()).orElseThrow(IssueService::projectArchived),
                command.title(),
                command.description(),
                status.id(),
                priority,
                command.assignee(),
                Actor.member(userId),
                bottomOf(workspaceId, status.id()),
                clock.instant());
        issues.save(issue);

        events.created(issue);
        if (issue.assignee() != null) {
            events.assigneeChanged(issue, null, userId);
        }
        return view(issue);
    }

    @Transactional(readOnly = true)
    public IssueView get(UUID userId, UUID workspaceId, UUID issueId) {
        access.requireMember(workspaceId, userId);
        return view(load(workspaceId, issueId));
    }

    /** Looks an issue up by its key, {@code WEB-12}. A key that is not well formed is simply not found. */
    @Transactional(readOnly = true)
    public IssueView getByKey(UUID userId, UUID workspaceId, String key) {
        access.requireMember(workspaceId, userId);
        IssueKey parsed = IssueKey.parse(key).orElseThrow(IssueService::notFound);
        Project project = projects.findByKey(workspaceId, parsed.project()).orElseThrow(IssueService::notFound);
        return view(issues.findByNumber(workspaceId, project.id(), parsed.number()).orElseThrow(IssueService::notFound));
    }

    @Transactional(readOnly = true)
    public IssuePageView list(UUID userId, UUID workspaceId, IssueFilter filter, int limit) {
        access.requireMember(workspaceId, userId);
        IssueList found = issues.list(workspaceId, filter, Math.clamp(limit, 1, MAX_LIST_LIMIT));
        Lookup lookup = names.resolve(workspaceId, actorsOf(found.items()));
        Map<UUID, Status> statuses = workflow.existing(workspaceId);
        List<IssueView> items = found.items().stream().map(issue -> view(issue, lookup, statuses)).toList();
        return new IssuePageView(items, found.total());
    }

    /** Edits title, description, status and priority. A new status puts the issue at the bottom of its column. */
    @Transactional
    public IssueView update(UUID userId, UUID workspaceId, UUID issueId, UpdateIssue command) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        Instant now = clock.instant();

        Set<String> changed = new LinkedHashSet<>();
        if (command.title() != null && issue.rename(command.title(), now)) {
            changed.add("title");
        }
        if (command.description() != null && issue.describe(command.description(), now)) {
            changed.add("description");
        }
        if (command.priority() != null && issue.changePriority(command.priority(), now)) {
            changed.add("priority");
        }
        if (command.statusId() != null && !command.statusId().equals(issue.statusId().value())) {
            StatusId target = workflow.require(workspaceId, command.statusId()).id();
            issue.moveTo(target, bottomOf(workspaceId, target), now);
            changed.add("status");
            changed.add("position");
        }

        if (!changed.isEmpty()) {
            issues.save(issue);
            events.updated(issue, changed, userId);
        }
        return view(issue);
    }

    /** Assigns the issue to a member or an agent, or to nobody when {@code assignee} is null. */
    @Transactional
    public IssueView assign(UUID userId, UUID workspaceId, UUID issueId, Actor assignee) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        requireAssignable(workspaceId, assignee);

        Actor previous = issue.assignee();
        if (issue.assign(assignee, clock.instant())) {
            issues.save(issue);
            events.assigneeChanged(issue, previous, userId);
        }
        return view(issue);
    }

    /**
     * Drags an issue to a column and a place in it, between two neighbours. {@code aboveId} is the issue that
     * will be directly above it and {@code belowId} the one directly below; either is null at the top or
     * bottom of the column (both null: append to the column). The server computes the position, so a client
     * can never write an arbitrary number.
     */
    @Transactional
    public IssueView move(UUID userId, UUID workspaceId, UUID issueId, UUID statusId, UUID aboveId, UUID belowId) {
        access.requireMember(workspaceId, userId);
        Issue issue = load(workspaceId, issueId);
        StatusId status = workflow.require(workspaceId, statusId).id();
        double position = positionBetween(workspaceId, issue, status, aboveId, belowId);

        StatusId previousStatus = issue.statusId();
        if (issue.moveTo(status, position, clock.instant())) {
            issues.save(issue);
            Set<String> changed = new LinkedHashSet<>();
            if (!previousStatus.equals(status)) {
                changed.add("status");
            }
            changed.add("position");
            events.updated(issue, changed, userId);
        }
        return view(issue);
    }

    /** Only the person who created the issue, or an admin or owner, may delete it. */
    @Transactional
    public void delete(UUID userId, UUID workspaceId, UUID issueId) {
        WorkspaceRole role = access.requireRole(workspaceId, userId, WorkspaceRole.MEMBER);
        Issue issue = load(workspaceId, issueId);
        boolean isCreator = issue.creator().equals(Actor.member(userId));
        if (!isCreator && !role.atLeast(WorkspaceRole.ADMIN)) {
            throw new ForbiddenException(
                    "issue.delete_forbidden", "Only the creator, an admin or an owner can delete this issue");
        }
        issues.delete(issue);
        events.deleted(issue);
    }

    // ---- positions ---------------------------------------------------------------------------------------

    private double bottomOf(UUID workspaceId, StatusId status) {
        OptionalDouble max = issues.maxPosition(workspaceId, status);
        return Positions.append(max.isPresent() ? max.getAsDouble() : null);
    }

    private double positionBetween(UUID workspaceId, Issue moving, StatusId target, UUID aboveId, UUID belowId) {
        if (aboveId == null && belowId == null) {
            return bottomOf(workspaceId, target);
        }
        Double above = neighbourPosition(workspaceId, moving, target, aboveId);
        Double below = neighbourPosition(workspaceId, moving, target, belowId);
        OptionalDouble position = between(above, below);
        if (position.isPresent()) {
            return position.getAsDouble();
        }

        // The two neighbours are too close to split: space the whole column out again, then try once more.
        Map<UUID, Double> renumbered = renumberColumn(workspaceId, moving, target);
        return between(
                        aboveId == null ? null : renumbered.get(aboveId),
                        belowId == null ? null : renumbered.get(belowId))
                .orElseThrow(() -> new IllegalStateException("No room between neighbours after renumbering"));
    }

    private Double neighbourPosition(UUID workspaceId, Issue moving, StatusId target, UUID neighbourId) {
        if (neighbourId == null) {
            return null;
        }
        if (neighbourId.equals(moving.id().value())) {
            throw new ValidationException("issue.invalid_move", "An issue cannot be placed next to itself");
        }
        Issue neighbour = issues.find(workspaceId, new IssueId(neighbourId)).orElseThrow(IssueService::staleMove);
        if (!neighbour.statusId().equals(target)) {
            throw staleMove();
        }
        return neighbour.position();
    }

    private static OptionalDouble between(Double above, Double below) {
        try {
            return Positions.between(above, below);
        } catch (IllegalArgumentException wrongOrder) {
            throw staleMove();
        }
    }

    /** Renumbers the column without the moving issue and returns the new positions by issue ID. */
    private Map<UUID, Double> renumberColumn(UUID workspaceId, Issue moving, StatusId target) {
        Map<UUID, Double> positions = new HashMap<>();
        double next = Positions.STEP;
        for (Issue other : issues.findByStatus(workspaceId, target)) {
            if (other.id().equals(moving.id())) {
                continue;
            }
            other.renumber(next);
            issues.save(other);
            positions.put(other.id().value(), next);
            next += Positions.STEP;
        }
        return positions;
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private Project activeProject(UUID workspaceId, UUID projectId) {
        if (projectId == null) {
            throw new ValidationException("issue.project_required", "Choose the project of the issue");
        }
        Project project = projects.find(workspaceId, new ProjectId(projectId))
                .orElseThrow(() -> new ValidationException(
                        "issue.invalid_project", "The project does not exist in this workspace"));
        project.requireActive();
        return project;
    }

    private void requireAssignable(UUID workspaceId, Actor assignee) {
        if (assignee == null) {
            return;
        }
        boolean valid = assignee.type() == ActorType.MEMBER
                ? access.isMember(workspaceId, assignee.id())
                : agents.exists(workspaceId, assignee.id());
        if (!valid) {
            throw new ValidationException("issue.invalid_assignee", "The assignee does not exist in this workspace");
        }
    }

    private Issue load(UUID workspaceId, UUID issueId) {
        return issues.find(workspaceId, new IssueId(issueId)).orElseThrow(IssueService::notFound);
    }

    private IssueView view(Issue issue) {
        return view(issue, names.resolve(issue.workspaceId(), actorsOf(List.of(issue))), workflow.existing(issue.workspaceId()));
    }

    private static IssueView view(Issue issue, Lookup lookup, Map<UUID, Status> statuses) {
        Status status = statuses.get(issue.statusId().value());
        if (status == null) {
            throw new IllegalStateException("Issue " + issue.id().value() + " has a status that does not exist");
        }
        return new IssueView(
                issue.id().value(),
                issue.workspaceId(),
                issue.projectId().value(),
                issue.key().toString(),
                issue.number(),
                issue.title(),
                issue.description(),
                new StatusRef(status.id().value(), status.name(), status.color(), status.category()),
                issue.attention(),
                issue.priority(),
                lookup.view(issue.assignee()),
                lookup.view(issue.creator()),
                issue.position(),
                issue.createdAt(),
                issue.updatedAt());
    }

    private static List<Actor> actorsOf(List<Issue> items) {
        List<Actor> actors = new ArrayList<>();
        for (Issue issue : items) {
            actors.add(issue.assignee());
            actors.add(issue.creator());
        }
        return actors;
    }

    static NotFoundException notFound() {
        return new NotFoundException("issue.not_found", "Issue not found");
    }

    private static ConflictException projectArchived() {
        return new ConflictException(
                "project.archived", "This project is archived. Restore it before changing it or adding issues.");
    }

    private static ConflictException staleMove() {
        return new ConflictException("issue.stale_move", "The board changed in the meantime. Reload and try again.");
    }
}
