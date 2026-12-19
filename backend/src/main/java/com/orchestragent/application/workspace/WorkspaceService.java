package com.orchestragent.application.workspace;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.AvatarFile;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.gateway.IProjectCounter;
import com.orchestragent.domain.workspace.interfaces.repository.IInvitationRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceService;
import com.orchestragent.domain.workspace.policy.MemberPolicy;
import com.orchestragent.domain.workspace.valueobject.Membership;
import com.orchestragent.domain.workspace.valueobject.ProjectCounts;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceOverview;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/**
 * Workspaces. The picture changes are not transactional as a whole on purpose, like the profile picture: no row stays
 * locked while the file storage is asked.
 */
public class WorkspaceService implements IWorkspaceService {

    private static final Logger log = LoggerFactory.getLogger(WorkspaceService.class);

    /** Last opened first (never opened last), then the newest membership first. */
    static final Comparator<Membership> LANDING_ORDER = Comparator
            .comparing((Membership m) -> m.member().lastOpenedAt().orElse(Instant.MIN), Comparator.reverseOrder())
            .thenComparing(m -> m.member().joinedAt(), Comparator.reverseOrder());

    private final IWorkspaceRepository workspaces;
    private final IMemberRepository members;
    private final IInvitationRepository invitations;
    private final IProjectCounter projects;
    private final IWorkspaceAccess access;
    private final IFileStorage files;
    private final Clock clock;
    private final Supplier<UUID> ids;

    public WorkspaceService(IWorkspaceRepository workspaces, IMemberRepository members,
                            IInvitationRepository invitations, IProjectCounter projects, IWorkspaceAccess access,
                            IFileStorage files, Clock clock, Supplier<UUID> ids) {
        this.workspaces = workspaces;
        this.members = members;
        this.invitations = invitations;
        this.projects = projects;
        this.access = access;
        this.files = files;
        this.clock = clock;
        this.ids = ids;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Membership> mine(UserId caller) {
        List<Member> mine = members.listByUser(caller);
        Map<WorkspaceId, Workspace> byId = workspaces.findAllById(mine.stream().map(Member::workspaceId).toList())
                .stream().collect(Collectors.toMap(Workspace::id, Function.identity()));
        return mine.stream().filter(m -> byId.containsKey(m.workspaceId()))
                .map(m -> new Membership(byId.get(m.workspaceId()), m)).sorted(LANDING_ORDER).toList();
    }

    @Override
    @Transactional
    public Membership create(UserId caller, WorkspaceName name, WorkspaceKey key) {
        Instant now = now();
        Workspace workspace = new Workspace(new WorkspaceId(ids.get()), key, name, Optional.empty(), now);
        workspaces.insert(workspace);
        Member owner = new Member(workspace.id(), caller, Role.OWNER, now, Optional.of(now));
        members.insert(owner);
        return new Membership(workspace, owner);
    }

    @Override
    @Transactional
    public Membership rename(UserId caller, WorkspaceId id, WorkspaceName name) {
        Member me = editor(caller, id);
        workspaces.rename(id, name);
        return new Membership(require(id), me);
    }

    @Override
    public Membership changeAvatar(UserId caller, WorkspaceId id, byte[] content) {
        Member me = editor(caller, id);
        Avatar avatar = Avatar.forUpload(content);
        String key = key(id, avatar.id());
        files.put(key, content, avatar.type().mediaType());
        Optional<Avatar> previous;
        try {
            previous = workspaces.replaceAvatar(id, Optional.of(avatar));
        } catch (RuntimeException e) {
            deleteUnused(key);
            throw e;
        }
        previous.ifPresent(old -> deleteUnused(key(id, old.id())));
        return new Membership(require(id), me);
    }

    @Override
    public Membership removeAvatar(UserId caller, WorkspaceId id) {
        Member me = editor(caller, id);
        workspaces.replaceAvatar(id, Optional.empty()).ifPresent(old -> deleteUnused(key(id, old.id())));
        return new Membership(require(id), me);
    }

    @Override
    public AvatarFile avatar(UserId caller, WorkspaceId id, UUID avatarId) {
        access.require(id, caller);
        return require(id).avatar().filter(current -> current.id().equals(avatarId))
                .flatMap(current -> files.read(key(id, current.id()))
                        .map(content -> new AvatarFile(current.type(), content)))
                .orElseThrow(() -> new DomainException(ErrorKind.NOT_FOUND, "not_found", "No such picture."));
    }

    @Override
    @Transactional
    public void opened(UserId caller, WorkspaceId id) {
        access.require(id, caller);
        members.markOpened(id, caller, now());
    }

    @Override
    @Transactional(readOnly = true)
    public WorkspaceOverview overview(UserId caller, WorkspaceId id) {
        access.require(id, caller);
        List<Member> all = members.listByWorkspace(id);
        Instant now = now();
        int pending = (int) invitations.pendingByWorkspace(id).stream().filter(i -> i.isUsable(now)).count();
        List<UserId> owners = all.stream().filter(m -> m.role() == Role.OWNER)
                .sorted(Comparator.comparing(Member::joinedAt)).map(Member::userId).toList();
        ProjectCounts projectCounts = projects.count(id);
        // Agents and machine runtimes are built in later steps; until then there are none.
        return new WorkspaceOverview(all.size(), pending, projectCounts.active(), projectCounts.archived(),
                projectCounts.openIssues(), 0, 0, owners);
    }

    /** The caller, when their role may edit the workspace. */
    private Member editor(UserId caller, WorkspaceId id) {
        Member me = access.require(id, caller);
        if (!MemberPolicy.canEditWorkspace(me.role())) {
            throw WorkspaceFailures.forbidden();
        }
        return me;
    }

    private Workspace require(WorkspaceId id) {
        return workspaces.findById(id).orElseThrow(WorkspaceFailures::notFound);
    }

    /** Postgres keeps microseconds: a time compared later must be the stored one. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    /** The change itself already stands (or already failed): a file left behind is only wasted space. */
    private void deleteUnused(String key) {
        try {
            files.delete(key);
        } catch (RuntimeException e) {
            log.warn("The unused file {} could not be deleted: {}", key, e.toString());
        }
    }

    private static String key(WorkspaceId id, UUID avatarId) {
        return "workspace/avatars/" + id + "/" + avatarId;
    }
}
