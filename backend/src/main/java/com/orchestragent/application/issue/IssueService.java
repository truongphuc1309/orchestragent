package com.orchestragent.application.issue;

import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IIssueRepository;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.interfaces.service.IIssueService;
import com.orchestragent.domain.issue.policy.IssuePolicy;
import com.orchestragent.domain.issue.valueobject.IssueDetails;
import com.orchestragent.domain.issue.valueobject.IssueEdit;
import com.orchestragent.domain.issue.valueobject.IssueFilter;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueList;
import com.orchestragent.domain.issue.valueobject.IssueView;
import com.orchestragent.domain.issue.valueobject.NewIssue;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.service.IMemberService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.springframework.transaction.annotation.Transactional;

/**
 * A change keeps its issue and the project for itself first and reads them after it (design D3): two changes at once run one
 * after the other, so changes of different values are both kept and the activity names what was really there before.
 */
public class IssueService implements IIssueService {

    private final IIssueRepository issues;
    private final IProjectRepository projects;
    private final IWorkspaceAccess access;
    private final IMemberService members;
    private final Clock clock;
    private final Supplier<UUID> ids;
    private final WorkspaceStatuses statuses;

    public IssueService(IIssueRepository issues, IProjectRepository projects, IStatusRepository statuses,
                        IWorkspaceAccess access, IMemberService members, Clock clock, Supplier<UUID> ids) {
        this.issues = issues;
        this.projects = projects;
        this.access = access;
        this.members = members;
        this.clock = clock;
        this.ids = ids;
        this.statuses = new WorkspaceStatuses(statuses, ids);
    }

    @Override
    @Transactional(readOnly = true)
    public IssueList list(UserId caller, WorkspaceId workspaceId, IssueFilter filter) {
        access.require(workspaceId, caller);
        Map<ProjectId, Project> shown = projects.listByWorkspace(workspaceId).stream()
                .filter(p -> filter.projects().isEmpty() ? !p.isArchived() : filter.projects().contains(p.key()))
                .collect(Collectors.toMap(Project::id, Function.identity()));
        requireKnown(shown.values().stream().map(Project::key).collect(Collectors.toSet()), filter.projects());
        if (shown.isEmpty()) {
            return new IssueList(List.of(), false);
        }
        List<Issue> found = issues.list(shown.keySet(), filter.mine() ? Optional.of(caller) : Optional.empty(),
                filter.statuses(), filter.assignees(), filter.unassigned(), filter.priorities(),
                IssuePolicy.MAX_LISTED + 1);
        Map<StatusId, Status> byId = statuses.ordered(workspaceId).stream()
                .collect(Collectors.toMap(Status::id, Function.identity()));
        return new IssueList(found.stream().limit(IssuePolicy.MAX_LISTED)
                .map(i -> new IssueView(i, shown.get(i.projectId()), byId.get(i.statusId()))).toList(),
                found.size() > IssuePolicy.MAX_LISTED);
    }

    @Override
    @Transactional(readOnly = true)
    public IssueDetails get(UserId caller, WorkspaceId workspaceId, IssueKey key) {
        access.require(workspaceId, caller);
        IssueView view = view(workspaceId, key);
        return new IssueDetails(view, issues.description(view.issue().id()), issues.events(view.issue().id()));
    }

    @Override
    @Transactional
    public IssueView create(UserId caller, WorkspaceId workspaceId, NewIssue given) {
        access.require(workspaceId, caller);
        given.assignee().ifPresent(person -> requireMember(caller, workspaceId, person));
        List<Status> all = statuses.all(workspaceId);
        // The order of the board starts with the category To do, which always has a status.
        Status status = given.status().map(id -> find(all, id)).orElseGet(all::getFirst);
        ProjectKey projectKey = given.project();
        int number = projects.takeIssueNumber(workspaceId, projectKey)
                .orElseThrow(() -> projects.find(workspaceId, projectKey).isPresent()
                        ? IssueFailures.projectArchived() : IssueFailures.projectNotFound());
        Project project = projects.find(workspaceId, projectKey).orElseThrow(IssueFailures::projectNotFound);
        Instant now = now();
        Issue issue = new Issue(new IssueId(ids.get()), workspaceId, project.id(), new IssueKey(projectKey, number),
                given.title(), status.id(), given.priority(), given.assignee(), caller, now, now);
        issues.insert(issue, given.description());
        return new IssueView(issue, project, status);
    }

    @Override
    @Transactional
    public IssueView edit(UserId caller, WorkspaceId workspaceId, IssueKey key, IssueEdit edit, ChangeSource source) {
        access.require(workspaceId, caller);
        Issue before = forChange(workspaceId, key);
        Issue after = before.with(edit.title().orElse(before.title()), edit.status().orElse(before.statusId()),
                edit.priority().orElse(before.priority()),
                edit.changesAssignee() ? edit.assignee() : before.assignee());
        List<Status> all = statuses.ordered(workspaceId);
        if (!after.statusId().equals(before.statusId())) {
            issues.insertEvent(IssueEvent.moved(ids.get(), before.id(), caller, source,
                    find(all, before.statusId()).name(), find(all, after.statusId()).name(), now()));
        }
        if (!after.assignee().equals(before.assignee())) {
            after.assignee().ifPresent(person -> requireMember(caller, workspaceId, person));
            issues.insertEvent(IssueEvent.assigned(ids.get(), before.id(), caller, source, before.assignee(),
                    after.assignee(), now()));
        }
        Optional<String> description = edit.description().map(d -> d.value());
        boolean sameText = description.isEmpty() || description.get().equals(issues.description(before.id()).value());
        if (!after.equals(before) || !sameText) {
            issues.update(after, edit.description());
        }
        return view(workspaceId, key);
    }

    @Override
    @Transactional
    public void delete(UserId caller, WorkspaceId workspaceId, IssueKey key) {
        Member me = access.require(workspaceId, caller);
        Issue issue = forChange(workspaceId, key);
        if (!IssuePolicy.canDelete(me.role(), issue.creator().equals(caller))) {
            throw IssueFailures.issueDeleteForbidden();
        }
        issues.delete(issue.id());
    }

    private Issue forChange(WorkspaceId workspaceId, IssueKey key) {
        Issue issue = issues.findForChange(workspaceId, key).orElseThrow(IssueFailures::issueNotFound);
        if (projects.find(workspaceId, key.project()).orElseThrow(IssueFailures::projectNotFound).isArchived()) {
            throw IssueFailures.projectArchived();
        }
        return issue;
    }

    private IssueView view(WorkspaceId workspaceId, IssueKey key) {
        Issue issue = issues.find(workspaceId, key).orElseThrow(IssueFailures::issueNotFound);
        return new IssueView(issue, projects.find(workspaceId, key.project()).orElseThrow(IssueFailures::projectNotFound),
                find(statuses.ordered(workspaceId), issue.statusId()));
    }

    /** Assigning needs a member; a person who left meanwhile stays on the issues they already have. */
    private void requireMember(UserId caller, WorkspaceId workspaceId, UserId person) {
        if (members.list(caller, workspaceId).stream().noneMatch(m -> m.userId().equals(person))) {
            throw WorkspaceFailures.memberNotFound();
        }
    }

    private static void requireKnown(Set<ProjectKey> known, Set<ProjectKey> named) {
        if (!known.containsAll(named)) {
            throw IssueFailures.projectNotFound();
        }
    }

    private static Status find(List<Status> all, StatusId id) {
        return all.stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow(IssueFailures::statusNotFound);
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
