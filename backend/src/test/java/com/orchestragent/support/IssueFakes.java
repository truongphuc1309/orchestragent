package com.orchestragent.support;

import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IIssueRepository;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/** In-memory fakes of the issue ports, for application tests without Spring or Postgres. */
public final class IssueFakes {

    private IssueFakes() {
    }

    public static final class InMemoryProjects implements IProjectRepository {
        public final List<Project> rows = new ArrayList<>();

        @Override
        public void insert(Project project) {
            if (find(project.workspaceId(), project.key()).isPresent()) {
                throw IssueFailures.projectKeyTaken();
            }
            rows.add(project);
        }

        @Override
        public Optional<Project> find(WorkspaceId workspaceId, ProjectKey key) {
            return rows.stream().filter(is(workspaceId, key)).findFirst();
        }

        @Override
        public List<Project> listByWorkspace(WorkspaceId workspaceId) {
            return rows.stream().filter(p -> p.workspaceId().equals(workspaceId)).toList();
        }

        @Override
        public boolean edit(WorkspaceId workspaceId, ProjectKey key, Optional<ProjectName> name,
                            Optional<ProjectDescription> description) {
            Optional<Project> active = find(workspaceId, key).filter(p -> !p.isArchived());
            active.ifPresent(p -> rows.set(rows.indexOf(p), new Project(p.id(), p.workspaceId(), p.key(),
                    name.orElse(p.name()), description.orElse(p.description()), p.archivedAt(), p.createdAt())));
            return active.isPresent();
        }

        @Override
        public void archive(WorkspaceId workspaceId, ProjectKey key, Instant at) {
            rows.replaceAll(p -> is(workspaceId, key).test(p) && !p.isArchived() ? archived(p, Optional.of(at)) : p);
        }

        @Override
        public void restore(WorkspaceId workspaceId, ProjectKey key) {
            rows.replaceAll(p -> is(workspaceId, key).test(p) ? archived(p, Optional.empty()) : p);
        }

        /** The next number of each project, as the column next_issue_number. */
        private final Map<ProjectId, Integer> numbers = new HashMap<>();

        @Override
        public OptionalInt takeIssueNumber(WorkspaceId workspaceId, ProjectKey key) {
            return find(workspaceId, key).filter(p -> !p.isArchived())
                    .map(p -> OptionalInt.of(numbers.merge(p.id(), 1, Integer::sum))).orElseGet(OptionalInt::empty);
        }

        private static Project archived(Project p, Optional<Instant> at) {
            return new Project(p.id(), p.workspaceId(), p.key(), p.name(), p.description(), at, p.createdAt());
        }

        private static Predicate<Project> is(WorkspaceId workspaceId, ProjectKey key) {
            return p -> p.workspaceId().equals(workspaceId) && p.key().equals(key);
        }
    }

    public static final class InMemoryStatuses implements IStatusRepository {
        public final List<Status> rows = new ArrayList<>();

        @Override
        public void lock(WorkspaceId workspaceId) {
            // One thread: nothing to wait for. IssueRepositoriesIT tests the real lock.
        }

        @Override
        public List<Status> listByWorkspace(WorkspaceId workspaceId) {
            return rows.stream().filter(s -> s.workspaceId().equals(workspaceId)).toList();
        }

        @Override
        public void insert(Status status) {
            rows.add(status);
        }

        @Override
        public void update(Status status) {
            rows.replaceAll(s -> s.id().equals(status.id()) ? status : s);
        }

        @Override
        public void lockForDelete(StatusId id) {
            // One thread: nothing to wait for. IssueRepositoryIT tests the real lock.
        }

        @Override
        public void delete(StatusId id) {
            rows.removeIf(s -> s.id().equals(id));
        }
    }

    public static final class InMemoryIssues implements IIssueRepository {
        public final List<Issue> rows = new ArrayList<>();
        public final Map<IssueId, IssueDescription> descriptions = new HashMap<>();
        public final List<IssueEvent> events = new ArrayList<>();
        /** How often a row was written after it was inserted. */
        public int updates;

        @Override
        public void insert(Issue issue, IssueDescription description) {
            rows.add(issue);
            descriptions.put(issue.id(), description);
        }

        @Override
        public Optional<Issue> find(WorkspaceId workspaceId, IssueKey key) {
            return rows.stream().filter(i -> i.workspaceId().equals(workspaceId) && i.key().equals(key)).findFirst();
        }

        @Override
        public Optional<Issue> findForChange(WorkspaceId workspaceId, IssueKey key) {
            return find(workspaceId, key);
        }

        @Override
        public IssueDescription description(IssueId id) {
            return descriptions.get(id);
        }

        @Override
        public void update(Issue issue, Optional<IssueDescription> description) {
            updates++;
            rows.replaceAll(i -> i.id().equals(issue.id()) ? issue : i);
            description.ifPresent(d -> descriptions.put(issue.id(), d));
        }

        @Override
        public void delete(IssueId id) {
            rows.removeIf(i -> i.id().equals(id));
            events.removeIf(e -> e.issueId().equals(id));
        }

        @Override
        public List<Issue> list(Set<ProjectId> projects, Optional<UserId> mine, Set<StatusId> statuses,
                                Set<UserId> assignees, boolean unassigned, Set<Priority> priorities, int limit) {
            return rows.stream().filter(i -> projects.contains(i.projectId()))
                    .filter(i -> mine.isEmpty() || i.creator().equals(mine.get()) || i.assignee().equals(mine))
                    .filter(i -> statuses.isEmpty() || statuses.contains(i.statusId()))
                    .filter(i -> !unassigned && assignees.isEmpty()
                            || i.assignee().map(assignees::contains).orElse(unassigned))
                    .filter(i -> priorities.isEmpty() || priorities.contains(i.priority())).limit(limit).toList();
        }

        @Override
        public void insertEvent(IssueEvent event) {
            events.add(event);
        }

        @Override
        public List<IssueEvent> events(IssueId id) {
            return events.stream().filter(e -> e.issueId().equals(id)).toList();
        }

        @Override
        public void moveAll(Status from, Status to, UserId actor, ChangeSource source) {
            for (Issue i : List.copyOf(rows)) {
                if (i.statusId().equals(from.id())) {
                    rows.set(rows.indexOf(i), i.with(i.title(), to.id(), i.priority(), i.assignee()));
                    events.add(IssueEvent.moved(UUID.randomUUID(), i.id(), actor, source, from.name(), to.name(),
                            Instant.EPOCH));
                }
            }
        }

        @Override
        public Map<ProjectId, Integer> countByProject(WorkspaceId workspaceId) {
            return rows.stream().filter(i -> i.workspaceId().equals(workspaceId))
                    .collect(Collectors.toMap(Issue::projectId, i -> 1, Integer::sum));
        }

        @Override
        public Map<StatusId, Integer> countByStatus(WorkspaceId workspaceId) {
            return rows.stream().filter(i -> i.workspaceId().equals(workspaceId))
                    .collect(Collectors.toMap(Issue::statusId, i -> 1, Integer::sum));
        }
    }
}
