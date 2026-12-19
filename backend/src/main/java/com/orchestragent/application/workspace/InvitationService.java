package com.orchestragent.application.workspace;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.InvitationOutlook;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.gateway.IInvitationMailer;
import com.orchestragent.domain.workspace.interfaces.repository.IInvitationRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.repository.IWorkspaceRepository;
import com.orchestragent.domain.workspace.interfaces.service.IInvitationService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.policy.InvitationLimits;
import com.orchestragent.domain.workspace.policy.MemberPolicy;
import com.orchestragent.domain.workspace.valueobject.InvitationEmail;
import com.orchestragent.domain.workspace.valueobject.InvitationSent;
import com.orchestragent.domain.workspace.valueobject.InvitationView;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.Membership;
import com.orchestragent.domain.workspace.valueobject.NewInvitation;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;

/**
 * Invitations by email. Saving an invitation publishes {@link InvitationSent} in the same transaction (event outbox);
 * {@link #deliver} sends the email after the commit (design D5).
 */
public class InvitationService implements IInvitationService {

    private final IWorkspaceRepository workspaces;
    private final IMemberRepository members;
    private final IInvitationRepository invitations;
    private final IWorkspaceAccess access;
    private final IUserService users;
    private final IRateLimiter limiter;
    private final IInvitationMailer mailer;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Supplier<UUID> ids;
    private final String appBaseUrl;

    public InvitationService(IWorkspaceRepository workspaces, IMemberRepository members,
                             IInvitationRepository invitations, IWorkspaceAccess access, IUserService users,
                             IRateLimiter limiter, IInvitationMailer mailer, ApplicationEventPublisher events,
                             Clock clock, Supplier<UUID> ids, String appBaseUrl) {
        this.workspaces = workspaces;
        this.members = members;
        this.invitations = invitations;
        this.access = access;
        this.users = users;
        this.limiter = limiter;
        this.mailer = mailer;
        this.events = events;
        this.clock = clock;
        this.ids = ids;
        this.appBaseUrl = appBaseUrl.endsWith("/") ? appBaseUrl.substring(0, appBaseUrl.length() - 1) : appBaseUrl;
    }

    @Override
    @Transactional
    public List<Invitation> invite(UserId caller, WorkspaceId workspaceId, List<NewInvitation> wanted) {
        Member me = access.require(workspaceId, caller);
        if (wanted.isEmpty()) {
            throw new DomainException(ErrorKind.INVALID, "invitation.none", "Enter at least one email address.");
        }
        if (wanted.size() > InvitationLimits.MAX_PER_REQUEST) {
            throw WorkspaceFailures.tooManyAtOnce();
        }
        Set<InvitedEmail> seen = new HashSet<>();
        for (NewInvitation w : wanted) {
            if (!MemberPolicy.canInvite(me.role(), w.role())) {
                throw WorkspaceFailures.forbidden();
            }
            if (!seen.add(w.email())) {
                throw WorkspaceFailures.duplicateEmail();
            }
        }
        Set<String> memberEmails = users.findAll(members.listByWorkspace(workspaceId).stream()
                .map(Member::userId).toList()).stream().map(u -> u.email().strip().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        Set<InvitedEmail> pending = invitations.pendingByWorkspace(workspaceId).stream().map(Invitation::email)
                .collect(Collectors.toSet());
        for (NewInvitation w : wanted) {
            if (memberEmails.contains(w.email().value())) {
                throw WorkspaceFailures.alreadyMember();
            }
            if (pending.contains(w.email())) {
                throw WorkspaceFailures.alreadyPending();
            }
        }
        Instant now = now();
        List<Invitation> saved = new ArrayList<>();
        for (NewInvitation w : wanted) {
            countEmail(workspaceId);
            Invitation invitation = Invitation.create(ids.get(), workspaceId, w.email(), w.role(), caller, now);
            invitations.insert(invitation);
            events.publishEvent(new InvitationSent(invitation.id(), invitation.sentAt()));
            saved.add(invitation);
        }
        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Invitation> pending(UserId caller, WorkspaceId workspaceId) {
        Member me = access.require(workspaceId, caller);
        if (!MemberPolicy.canManageInvitations(me.role())) {
            throw WorkspaceFailures.forbidden();
        }
        return invitations.pendingByWorkspace(workspaceId);
    }

    @Override
    @Transactional
    public Invitation resend(UserId caller, WorkspaceId workspaceId, UUID invitationId) {
        Invitation invitation = managed(caller, workspaceId, invitationId);
        countEmail(workspaceId);
        Invitation again = invitation.resent(now());
        invitations.resend(again.id(), again.sentAt(), again.expiresAt());
        events.publishEvent(new InvitationSent(again.id(), again.sentAt()));
        return again;
    }

    @Override
    @Transactional
    public void revoke(UserId caller, WorkspaceId workspaceId, UUID invitationId) {
        invitations.revoke(managed(caller, workspaceId, invitationId).id());
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvitationView> mine(UserId caller) {
        Optional<InvitedEmail> email = emailOf(users.me(caller));
        if (email.isEmpty()) {
            return List.of();
        }
        Instant now = now();
        Set<WorkspaceId> joined = members.listByUser(caller).stream().map(Member::workspaceId)
                .collect(Collectors.toSet());
        List<Invitation> usable = invitations.pendingByEmail(email.get()).stream()
                .filter(i -> i.isUsable(now) && !joined.contains(i.workspaceId())).toList();
        Map<WorkspaceId, Workspace> byId = workspaces.findAllById(usable.stream().map(Invitation::workspaceId).toList())
                .stream().collect(Collectors.toMap(Workspace::id, Function.identity()));
        return usable.stream().filter(i -> byId.containsKey(i.workspaceId()))
                .map(i -> new InvitationView(i, byId.get(i.workspaceId()), memberCount(i.workspaceId()), InvitationOutlook.VALID))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public InvitationView view(UserId caller, UUID invitationId) {
        Invitation invitation = invitations.findById(invitationId).orElseThrow(WorkspaceFailures::invitationNotFound);
        Workspace workspace = workspaces.findById(invitation.workspaceId())
                .orElseThrow(WorkspaceFailures::invitationNotFound);
        return new InvitationView(invitation, workspace, memberCount(workspace.id()),
                outlook(invitation, users.me(caller), now()));
    }

    @Override
    @Transactional
    public Membership accept(UserId caller, UUID invitationId) {
        Invitation invitation = invitations.lock(invitationId).orElseThrow(WorkspaceFailures::invitationNotFound);
        Workspace workspace = workspaces.findById(invitation.workspaceId())
                .orElseThrow(WorkspaceFailures::invitationNotFound);
        User me = users.me(caller);
        Instant now = now();
        boolean forMe = invitation.email().matches(me.email());
        Optional<Member> already = members.find(workspace.id(), caller);
        if (already.isPresent()) {
            if (forMe && invitation.isPending()) {
                invitations.accept(invitation.id(), caller, now);
            }
            members.markOpened(workspace.id(), caller, now);
            return new Membership(workspace, members.find(workspace.id(), caller).orElseThrow());
        }
        switch (outlook(invitation, me, now)) {
            case VALID -> {
            }
            case EXPIRED -> throw WorkspaceFailures.expired();
            case REVOKED -> throw WorkspaceFailures.revoked();
            case USED, JOINED -> throw WorkspaceFailures.notPending();
            case OTHER_ACCOUNT -> throw WorkspaceFailures.otherAccount();
        }
        Member member = new Member(workspace.id(), caller, invitation.role(), now, Optional.of(now));
        members.insert(member);
        invitations.accept(invitation.id(), caller, now);
        return new Membership(workspace, member);
    }

    @Override
    @Transactional(readOnly = true)
    public void deliver(UUID invitationId, Instant sentAt) {
        Optional<Invitation> found = invitations.findById(invitationId)
                .filter(i -> i.isPending() && i.sentAt().equals(sentAt));
        if (found.isEmpty()) {
            return;
        }
        Invitation invitation = found.get();
        Optional<Workspace> workspace = workspaces.findById(invitation.workspaceId());
        if (workspace.isEmpty()) {
            return;
        }
        String inviter = users.findAll(List.of(invitation.invitedBy())).stream().findFirst().map(User::displayName)
                .orElse("Someone");
        mailer.send(new InvitationEmail(invitation.email(), workspace.get().name().value(), inviter, invitation.role(),
                appBaseUrl + "/invitations/" + invitation.id(), invitation.expiresAt()));
    }

    /** What the invitation page offers this person (design D7); the order decides which message wins. */
    static InvitationOutlook outlook(Invitation invitation, User me, boolean member, Instant now) {
        if (member) {
            return InvitationOutlook.JOINED;
        }
        if (invitation.state() == InvitationState.ACCEPTED) {
            return InvitationOutlook.USED;
        }
        if (invitation.state() == InvitationState.REVOKED) {
            return InvitationOutlook.REVOKED;
        }
        if (invitation.isExpired(now)) {
            return InvitationOutlook.EXPIRED;
        }
        if (!invitation.email().matches(me.email())) {
            return InvitationOutlook.OTHER_ACCOUNT;
        }
        return InvitationOutlook.VALID;
    }

    private InvitationOutlook outlook(Invitation invitation, User me, Instant now) {
        return outlook(invitation, me, members.find(invitation.workspaceId(), me.id()).isPresent(), now);
    }

    /** A pending invitation of this workspace whose role the caller may invite. */
    private Invitation managed(UserId caller, WorkspaceId workspaceId, UUID invitationId) {
        Member me = access.require(workspaceId, caller);
        if (!MemberPolicy.canManageInvitations(me.role())) {
            throw WorkspaceFailures.forbidden();
        }
        Invitation invitation = invitations.lock(invitationId)
                .filter(i -> i.workspaceId().equals(workspaceId) && i.isPending())
                .orElseThrow(WorkspaceFailures::invitationNotFound);
        if (!MemberPolicy.canInvite(me.role(), invitation.role())) {
            throw WorkspaceFailures.forbidden();
        }
        return invitation;
    }

    private int memberCount(WorkspaceId workspaceId) {
        return members.listByWorkspace(workspaceId).size();
    }

    /** One more email of this workspace in the current window; refused over the daily limit. */
    private void countEmail(WorkspaceId workspaceId) {
        try {
            limiter.hit(InvitationLimits.RATE_RULE, workspaceId.toString(), InvitationLimits.EMAILS_PER_WINDOW,
                    InvitationLimits.WINDOW);
        } catch (DomainException e) {
            if (e.kind() == ErrorKind.RATE_LIMITED) {
                throw WorkspaceFailures.rateLimited(e.retryAfter().orElse(InvitationLimits.WINDOW));
            }
            throw e;
        }
    }

    private static Optional<InvitedEmail> emailOf(User user) {
        try {
            return Optional.of(new InvitedEmail(user.email()));
        } catch (DomainException e) {
            return Optional.empty();
        }
    }

    /** Postgres keeps microseconds: {@code sentAt} is compared with the stored value later. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
