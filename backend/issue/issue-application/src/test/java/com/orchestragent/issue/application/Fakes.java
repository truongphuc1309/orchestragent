package com.orchestragent.issue.application;

import com.orchestragent.identity.contract.UserDirectory;
import com.orchestragent.identity.contract.UserView;
import com.orchestragent.issue.application.port.AgentDirectory;
import com.orchestragent.issue.application.port.AttachmentStorage;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.CommentRepository;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueFilter;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueList;
import com.orchestragent.issue.domain.IssueNumbers;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Project;
import com.orchestragent.issue.domain.ProjectId;
import com.orchestragent.issue.domain.ProjectKey;
import com.orchestragent.issue.domain.ProjectRepository;
import com.orchestragent.issue.domain.Positions;
import com.orchestragent.issue.domain.Status;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.issue.domain.StatusId;
import com.orchestragent.issue.domain.StatusRepository;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.workspace.contract.WorkspaceAccess;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import java.util.UUID;

/** In-memory implementations of the ports, so use cases are tested without Spring or a database. */
final class Fakes {

    private Fakes() {
    }

    static Clock clock() {
        return Clock.fixed(Instant.parse("2026-01-01T10:00:00Z"), ZoneOffset.UTC);
    }

    static final class InMemoryIssues implements IssueRepository {

        final Map<IssueId, Issue> stored = new LinkedHashMap<>();

        @Override
        public void save(Issue issue) {
            stored.put(issue.id(), issue);
        }

        @Override
        public void delete(Issue issue) {
            stored.remove(issue.id());
        }

        @Override
        public Optional<Issue> find(UUID workspaceId, IssueId id) {
            return Optional.ofNullable(stored.get(id)).filter(issue -> issue.workspaceId().equals(workspaceId));
        }

        @Override
        public Optional<Issue> findByNumber(UUID workspaceId, ProjectId projectId, int number) {
            return stored.values().stream()
                    .filter(issue -> issue.workspaceId().equals(workspaceId)
                            && issue.projectId().equals(projectId)
                            && issue.number() == number)
                    .findFirst();
        }

        @Override
        public IssueList list(UUID workspaceId, IssueFilter filter, int limit) {
            List<Issue> matching = stored.values().stream()
                    .filter(issue -> issue.workspaceId().equals(workspaceId))
                    .filter(issue -> filter.projectIds().isEmpty() || filter.projectIds().contains(issue.projectId().value()))
                    .filter(issue -> filter.statusIds().isEmpty() || filter.statusIds().contains(issue.statusId().value()))
                    .filter(issue -> filter.priorities().isEmpty() || filter.priorities().contains(issue.priority()))
                    .filter(issue -> !filter.filtersAssignee() || matchesAssignee(issue, filter))
                    .sorted(Comparator.comparing(Issue::createdAt).thenComparing(issue -> issue.id().value()).reversed())
                    .toList();
            return new IssueList(matching.stream().limit(limit).toList(), matching.size());
        }

        private static boolean matchesAssignee(Issue issue, IssueFilter filter) {
            return issue.assignee() == null
                    ? filter.unassigned()
                    : filter.assigneeIds().contains(issue.assignee().id());
        }

        @Override
        public List<Issue> findByStatus(UUID workspaceId, StatusId status) {
            return stored.values().stream()
                    .filter(issue -> issue.workspaceId().equals(workspaceId) && issue.statusId().equals(status))
                    .sorted(Comparator.comparingDouble(Issue::position).thenComparing(Issue::createdAt))
                    .toList();
        }

        @Override
        public OptionalDouble maxPosition(UUID workspaceId, StatusId status) {
            return findByStatus(workspaceId, status).stream().mapToDouble(Issue::position).max();
        }

        @Override
        public Map<UUID, Long> countByStatus(UUID workspaceId) {
            Map<UUID, Long> counts = new HashMap<>();
            stored.values().stream()
                    .filter(issue -> issue.workspaceId().equals(workspaceId))
                    .forEach(issue -> counts.merge(issue.statusId().value(), 1L, Long::sum));
            return counts;
        }

        /** Like the real statement: a shift that keeps the order and starts one step below the target's last issue. */
        @Override
        public int moveAll(UUID workspaceId, StatusId from, StatusId to) {
            List<Issue> moving = findByStatus(workspaceId, from);
            if (moving.isEmpty()) {
                return 0;
            }
            double shift = maxPosition(workspaceId, to).orElse(0) - moving.get(0).position() + Positions.STEP;
            for (Issue issue : moving) {
                issue.moveTo(to, issue.position() + shift, clock().instant());
            }
            return moving.size();
        }
    }

    /** The statuses of every workspace. {@link #named} finds one by name, adding it (in "to do") when absent. */
    static final class InMemoryStatuses implements StatusRepository {

        final Map<StatusId, Status> stored = new LinkedHashMap<>();

        /** The ID of the status called {@code name}; the starting statuses are created first, others on demand. */
        UUID named(UUID workspaceId, String name) {
            if (findAll(workspaceId).isEmpty()) {
                insertIfAbsent(Status.defaults(workspaceId, clock().instant()));
            }
            return findAll(workspaceId).stream()
                    .filter(status -> status.name().equalsIgnoreCase(name))
                    .findFirst()
                    .orElseGet(() -> {
                        Status added = Status.create(
                                workspaceId,
                                name,
                                StatusColor.GRAY,
                                StatusCategory.TODO,
                                findAll(workspaceId).size() + 1,
                                clock().instant());
                        save(added);
                        return added;
                    })
                    .id()
                    .value();
        }

        @Override
        public void save(Status status) {
            stored.put(status.id(), status);
        }

        @Override
        public void delete(Status status) {
            stored.remove(status.id());
        }

        @Override
        public Optional<Status> find(UUID workspaceId, StatusId id) {
            return Optional.ofNullable(stored.get(id)).filter(status -> status.workspaceId().equals(workspaceId));
        }

        @Override
        public List<Status> findAll(UUID workspaceId) {
            return stored.values().stream()
                    .filter(status -> status.workspaceId().equals(workspaceId))
                    .sorted(Comparator.comparingInt(Status::position))
                    .toList();
        }

        @Override
        public boolean nameExists(UUID workspaceId, String name, StatusId except) {
            return findAll(workspaceId).stream()
                    .anyMatch(status -> status.name().equalsIgnoreCase(name) && !status.id().equals(except));
        }

        @Override
        public void insertIfAbsent(List<Status> statuses) {
            for (Status status : statuses) {
                if (!nameExists(status.workspaceId(), status.name(), null)) {
                    save(status);
                }
            }
        }
    }

    static final class InMemoryComments implements CommentRepository {

        final List<Comment> stored = new ArrayList<>();

        @Override
        public void save(Comment comment) {
            stored.add(comment);
        }

        @Override
        public boolean existsBySourceEvent(UUID eventId) {
            return stored.stream().anyMatch(comment -> eventId.equals(comment.sourceEventId()));
        }

        @Override
        public List<Comment> findByIssue(UUID workspaceId, IssueId issueId) {
            return stored.stream()
                    .filter(c -> c.workspaceId().equals(workspaceId) && c.issueId().equals(issueId))
                    .sorted(Comparator.comparing(Comment::createdAt))
                    .toList();
        }
    }

    static class InMemoryAttachments implements AttachmentRepository {

        final Map<AttachmentId, Attachment> stored = new LinkedHashMap<>();

        @Override
        public void save(Attachment attachment) {
            stored.put(attachment.id(), attachment);
        }

        @Override
        public Optional<Attachment> find(UUID workspaceId, IssueId issueId, AttachmentId id) {
            return Optional.ofNullable(stored.get(id))
                    .filter(a -> a.workspaceId().equals(workspaceId) && a.issueId().equals(issueId));
        }

        @Override
        public List<Attachment> findAttached(UUID workspaceId, IssueId issueId) {
            return stored.values().stream()
                    .filter(a -> a.workspaceId().equals(workspaceId) && a.issueId().equals(issueId) && !a.isStaged())
                    .sorted(Comparator.comparing(Attachment::createdAt))
                    .toList();
        }

        @Override
        public List<Attachment> findStagedByIds(UUID workspaceId, IssueId issueId, Collection<AttachmentId> ids) {
            return stored.values().stream()
                    .filter(a -> a.workspaceId().equals(workspaceId) && a.issueId().equals(issueId) && a.isStaged())
                    .filter(a -> ids.contains(a.id()))
                    .toList();
        }

        @Override
        public List<Attachment> findStagedByTask(UUID taskId) {
            return stored.values().stream().filter(a -> a.isStaged() && taskId.equals(a.taskId())).toList();
        }

        @Override
        public int countByIssue(UUID workspaceId, IssueId issueId) {
            return (int) stored.values().stream()
                    .filter(a -> a.workspaceId().equals(workspaceId) && a.issueId().equals(issueId))
                    .count();
        }

        @Override
        public int countStagedByTask(UUID taskId) {
            return findStagedByTask(taskId).size();
        }

        @Override
        public void delete(AttachmentId id) {
            stored.remove(id);
        }

        @Override
        public List<Attachment> deleteStagedCreatedBefore(Instant cutoff) {
            List<Attachment> expired = stored.values().stream()
                    .filter(a -> a.isStaged() && a.createdAt().isBefore(cutoff))
                    .toList();
            expired.forEach(a -> stored.remove(a.id()));
            return expired;
        }
    }

    /** Files in memory. {@code failing} makes every call fail, as a store that is down does. */
    static final class InMemoryAttachmentStorage implements AttachmentStorage {

        final Map<String, byte[]> objects = new LinkedHashMap<>();
        boolean failing;

        private static String key(IssueId issueId, AttachmentId id) {
            return issueId.value() + "/" + id.value();
        }

        @Override
        public void store(IssueId issueId, AttachmentId id, long size, java.io.InputStream content) {
            if (failing) {
                throw new IllegalStateException("The store is down");
            }
            try {
                byte[] bytes = content.readAllBytes();
                if (bytes.length != size) {
                    throw new IllegalArgumentException("Size does not match the content");
                }
                objects.put(key(issueId, id), bytes);
            } catch (java.io.IOException e) {
                throw new java.io.UncheckedIOException(e);
            }
        }

        @Override
        public Optional<java.io.InputStream> open(IssueId issueId, AttachmentId id) {
            return Optional.ofNullable(objects.get(key(issueId, id))).map(java.io.ByteArrayInputStream::new);
        }

        @Override
        public void discard(IssueId issueId, AttachmentId id) {
            objects.remove(key(issueId, id));
        }

        @Override
        public void discardAll(IssueId issueId) {
            if (failing) {
                throw new IllegalStateException("The store is down");
            }
            objects.keySet().removeIf(key -> key.startsWith(issueId.value() + "/"));
        }
    }

    static final class InMemoryProjects implements ProjectRepository {

        final Map<ProjectId, Project> stored = new LinkedHashMap<>();
        private final Map<UUID, UUID> defaults = new HashMap<>();

        /** The ID of an active project of the workspace (key {@code WEB}), created on first use. */
        UUID defaultIn(UUID workspaceId) {
            return defaults.computeIfAbsent(workspaceId, ws -> add(ws, "WEB").id().value());
        }

        Project add(UUID workspaceId, String key) {
            Project project = Project.create(
                    workspaceId, new ProjectKey(key), key + " project", "", UUID.randomUUID(), clock().instant());
            save(project);
            return project;
        }

        @Override
        public void save(Project project) {
            stored.put(project.id(), project);
        }

        @Override
        public Optional<Project> find(UUID workspaceId, ProjectId id) {
            return Optional.ofNullable(stored.get(id)).filter(project -> project.workspaceId().equals(workspaceId));
        }

        @Override
        public Optional<Project> findByKey(UUID workspaceId, ProjectKey key) {
            return stored.values().stream()
                    .filter(project -> project.workspaceId().equals(workspaceId) && project.key().equals(key))
                    .findFirst();
        }

        @Override
        public boolean keyExists(UUID workspaceId, ProjectKey key) {
            return findByKey(workspaceId, key).isPresent();
        }

        @Override
        public List<Project> list(UUID workspaceId, boolean includeArchived) {
            return stored.values().stream()
                    .filter(project -> project.workspaceId().equals(workspaceId))
                    .filter(project -> includeArchived || !project.isArchived())
                    .sorted(Comparator.comparing(project -> project.key().value()))
                    .toList();
        }
    }

    /** Counts per project, and like the real counter hands out nothing for an archived or foreign project. */
    static final class InMemoryNumbers implements IssueNumbers {

        private final InMemoryProjects projects;
        private final Map<ProjectId, Integer> last = new HashMap<>();

        InMemoryNumbers(InMemoryProjects projects) {
            this.projects = projects;
        }

        @Override
        public OptionalInt next(UUID workspaceId, ProjectId projectId) {
            Optional<Project> project = projects.find(workspaceId, projectId).filter(found -> !found.isArchived());
            return project.isEmpty() ? OptionalInt.empty() : OptionalInt.of(last.merge(projectId, 1, Integer::sum));
        }
    }

    /** Membership as the workspace context would answer it. */
    static final class FakeAccess implements WorkspaceAccess {

        private final Map<UUID, Map<UUID, WorkspaceRole>> roles = new HashMap<>();

        void join(UUID workspaceId, UUID userId, WorkspaceRole role) {
            roles.computeIfAbsent(workspaceId, id -> new LinkedHashMap<>()).put(userId, role);
        }

        @Override
        public void requireMember(UUID workspaceId, UUID userId) {
            requireRole(workspaceId, userId, WorkspaceRole.MEMBER);
        }

        @Override
        public WorkspaceRole requireRole(UUID workspaceId, UUID userId, WorkspaceRole minimum) {
            WorkspaceRole actual = roles.getOrDefault(workspaceId, Map.of()).get(userId);
            if (actual == null) {
                throw new NotFoundException("workspace.not_found", "Workspace not found");
            }
            if (!actual.atLeast(minimum)) {
                throw new ForbiddenException("workspace.role_required", "Role too low");
            }
            return actual;
        }

        @Override
        public boolean isMember(UUID workspaceId, UUID userId) {
            return roles.getOrDefault(workspaceId, Map.of()).containsKey(userId);
        }

        @Override
        public List<UUID> listMemberIds(UUID workspaceId) {
            return List.copyOf(roles.getOrDefault(workspaceId, Map.of()).keySet());
        }
    }

    static final class FakeUsers implements UserDirectory {

        final Map<UUID, UserView> byId = new HashMap<>();

        UserView add(String name) {
            UserView user = new UserView(UUID.randomUUID(), name.toLowerCase() + "@example.com", name, null);
            byId.put(user.id(), user);
            return user;
        }

        @Override
        public Optional<UserView> findById(UUID userId) {
            return Optional.ofNullable(byId.get(userId));
        }

        @Override
        public Optional<UserView> findByEmail(String email) {
            return byId.values().stream().filter(u -> u.email().equalsIgnoreCase(email.trim())).findFirst();
        }

        @Override
        public Map<UUID, UserView> findByIds(Collection<UUID> userIds) {
            Map<UUID, UserView> result = new HashMap<>();
            userIds.forEach(id -> {
                if (byId.containsKey(id)) {
                    result.put(id, byId.get(id));
                }
            });
            return result;
        }
    }

    /** Agents that exist in a workspace, as the agent context will answer once it exists. */
    static final class FakeAgents implements AgentDirectory {

        final Map<UUID, String> byId = new HashMap<>();
        final Map<UUID, String> pictures = new HashMap<>();

        UUID add(String name) {
            UUID id = UUID.randomUUID();
            byId.put(id, name);
            return id;
        }

        /** An agent with a picture. */
        UUID add(String name, String avatarUrl) {
            UUID id = add(name);
            pictures.put(id, avatarUrl);
            return id;
        }

        @Override
        public boolean exists(UUID workspaceId, UUID agentId) {
            return byId.containsKey(agentId);
        }

        @Override
        public Map<UUID, AgentRef> refs(UUID workspaceId, Collection<UUID> agentIds) {
            Map<UUID, AgentRef> result = new HashMap<>();
            agentIds.forEach(id -> {
                if (byId.containsKey(id)) {
                    result.put(id, new AgentRef(byId.get(id), pictures.get(id)));
                }
            });
            return result;
        }
    }
}
