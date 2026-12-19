package com.orchestragent.support;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.gateway.IInvitationMailer;
import com.orchestragent.domain.workspace.interfaces.repository.IInvitationRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.valueobject.InvitationEmail;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/** In-memory fakes of the workspace ports, for application tests without Spring or Postgres. */
public final class WorkspaceFakes {

    private WorkspaceFakes() {
    }

    public static final class InMemoryWorkspaces implements IWorkspaceRepository {
        public final Map<WorkspaceId, Workspace> rows = new LinkedHashMap<>();
        public boolean failAvatarChanges;

        @Override
        public void insert(Workspace workspace) {
            if (rows.values().stream().anyMatch(w -> w.key().equals(workspace.key()))) {
                throw WorkspaceFailures.keyTaken();
            }
            rows.put(workspace.id(), workspace);
        }

        @Override
        public Optional<Workspace> findById(WorkspaceId id) {
            return Optional.ofNullable(rows.get(id));
        }

        @Override
        public List<Workspace> findAllById(Collection<WorkspaceId> ids) {
            return ids.stream().distinct().map(rows::get).filter(Objects::nonNull).toList();
        }

        @Override
        public Optional<Workspace> lock(WorkspaceId id) {
            return findById(id);
        }

        @Override
        public void rename(WorkspaceId id, WorkspaceName name) {
            rows.computeIfPresent(id, (k, w) -> new Workspace(w.id(), w.key(), name, w.avatar(), w.createdAt()));
        }

        @Override
        public Optional<Avatar> replaceAvatar(WorkspaceId id, Optional<Avatar> avatar) {
            if (failAvatarChanges) {
                throw new IllegalStateException("database down");
            }
            Workspace w = rows.get(id);
            rows.put(id, new Workspace(w.id(), w.key(), w.name(), avatar, w.createdAt()));
            return w.avatar();
        }
    }

    public static final class InMemoryMembers implements IMemberRepository {
        public final List<Member> rows = new ArrayList<>();

        @Override
        public boolean insert(Member member) {
            if (find(member.workspaceId(), member.userId()).isPresent()) {
                return false;
            }
            rows.add(member);
            return true;
        }

        @Override
        public Optional<Member> find(WorkspaceId workspaceId, UserId userId) {
            return rows.stream().filter(m -> m.workspaceId().equals(workspaceId) && m.userId().equals(userId))
                    .findFirst();
        }

        @Override
        public List<Member> listByWorkspace(WorkspaceId workspaceId) {
            return rows.stream().filter(m -> m.workspaceId().equals(workspaceId)).toList();
        }

        @Override
        public List<Member> listByUser(UserId userId) {
            return rows.stream().filter(m -> m.userId().equals(userId)).toList();
        }

        @Override
        public void updateRole(WorkspaceId workspaceId, UserId userId, Role role) {
            replace(workspaceId, userId, m -> new Member(m.workspaceId(), m.userId(), role, m.joinedAt(),
                    m.lastOpenedAt()));
        }

        @Override
        public void delete(WorkspaceId workspaceId, UserId userId) {
            rows.removeIf(m -> m.workspaceId().equals(workspaceId) && m.userId().equals(userId));
        }

        @Override
        public void markOpened(WorkspaceId workspaceId, UserId userId, Instant at) {
            replace(workspaceId, userId, m -> new Member(m.workspaceId(), m.userId(), m.role(), m.joinedAt(),
                    Optional.of(at)));
        }

        private void replace(WorkspaceId workspaceId, UserId userId, java.util.function.UnaryOperator<Member> change) {
            rows.replaceAll(m -> m.workspaceId().equals(workspaceId) && m.userId().equals(userId) ? change.apply(m) : m);
        }
    }

    public static final class InMemoryInvitations implements IInvitationRepository {
        public final Map<UUID, Invitation> rows = new LinkedHashMap<>();

        @Override
        public void insert(Invitation invitation) {
            boolean pending = rows.values().stream().anyMatch(i -> i.isPending()
                    && i.workspaceId().equals(invitation.workspaceId()) && i.email().equals(invitation.email()));
            if (pending) {
                throw WorkspaceFailures.alreadyPending();
            }
            rows.put(invitation.id(), invitation);
        }

        @Override
        public Optional<Invitation> findById(UUID id) {
            return Optional.ofNullable(rows.get(id));
        }

        @Override
        public Optional<Invitation> lock(UUID id) {
            return findById(id);
        }

        @Override
        public List<Invitation> pendingByWorkspace(WorkspaceId workspaceId) {
            return rows.values().stream().filter(i -> i.isPending() && i.workspaceId().equals(workspaceId))
                    .sorted(Comparator.comparing(Invitation::sentAt).reversed()).toList();
        }

        @Override
        public List<Invitation> pendingByEmail(InvitedEmail email) {
            return rows.values().stream().filter(i -> i.isPending() && i.email().equals(email)).toList();
        }

        @Override
        public void resend(UUID id, Instant sentAt, Instant expiresAt) {
            Invitation i = rows.get(id);
            rows.put(id, new Invitation(i.id(), i.workspaceId(), i.email(), i.role(), i.invitedBy(), sentAt, expiresAt,
                    i.state(), i.acceptedBy()));
        }

        @Override
        public void revoke(UUID id) {
            Invitation i = rows.get(id);
            if (i.isPending()) {
                rows.put(id, new Invitation(i.id(), i.workspaceId(), i.email(), i.role(), i.invitedBy(), i.sentAt(),
                        i.expiresAt(), InvitationState.REVOKED, Optional.empty()));
            }
        }

        @Override
        public void accept(UUID id, UserId by, Instant at) {
            Invitation i = rows.get(id);
            if (i.isPending()) {
                rows.put(id, new Invitation(i.id(), i.workspaceId(), i.email(), i.role(), i.invitedBy(), i.sentAt(),
                        i.expiresAt(), InvitationState.ACCEPTED, Optional.of(by)));
            }
        }
    }

    /** Keeps the emails it was asked to send; {@code down} makes it throw like an unreachable mail server. */
    public static final class RecordingMailer implements IInvitationMailer {
        public final List<InvitationEmail> sent = new ArrayList<>();
        public boolean down;

        @Override
        public void send(InvitationEmail email) {
            if (down) {
                throw new IllegalStateException("mail server down");
            }
            sent.add(email);
        }
    }

    /** {@link IUserService} on the identity fake. */
    public static final class FakeUserService implements IUserService {
        private final IdentityFakes.InMemoryUsers users;

        public FakeUserService(IdentityFakes.InMemoryUsers users) {
            this.users = users;
        }

        @Override
        public User me(UserId id) {
            return users.findById(id).orElseThrow(AuthFailures::unauthenticated);
        }

        @Override
        public List<User> findAll(Collection<UserId> ids) {
            return users.findAllById(ids);
        }
    }
}
