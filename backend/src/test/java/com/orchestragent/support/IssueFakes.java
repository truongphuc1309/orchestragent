package com.orchestragent.support;

import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.exception.IssueFailures;
import com.orchestragent.domain.issue.interfaces.repository.IProjectRepository;
import com.orchestragent.domain.issue.interfaces.repository.IStatusRepository;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;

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
        public void delete(StatusId id) {
            rows.removeIf(s -> s.id().equals(id));
        }
    }
}
