package com.orchestragent.domain.workspace.interfaces.service;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.valueobject.InvitationView;
import com.orchestragent.domain.workspace.valueobject.Membership;
import com.orchestragent.domain.workspace.valueobject.NewInvitation;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Invitations by email, from sending to joining. */
public interface IInvitationService {

    /**
     * Invites every address or none: each is checked (role allowed, not a member, no pending invitation, the daily
     * limit) before any is saved. Each saved invitation is emailed after the commit.
     */
    List<Invitation> invite(UserId caller, WorkspaceId workspaceId, List<NewInvitation> invitations);

    /** Pending invitations, expired ones included, newest first. Owners and admins. */
    List<Invitation> pending(UserId caller, WorkspaceId workspaceId);

    /** Sends the email again and starts the validity again. */
    Invitation resend(UserId caller, WorkspaceId workspaceId, UUID invitationId);

    /** The link stops working at once. */
    void revoke(UserId caller, WorkspaceId workspaceId, UUID invitationId);

    /** Usable invitations for the caller's email, for the onboarding page. */
    List<InvitationView> mine(UserId caller);

    /** What the invitation page shows to the caller. */
    InvitationView view(UserId caller, UUID invitationId);

    /** Joins with the invitation; the caller's email must be the invited address. */
    Membership accept(UserId caller, UUID invitationId);

    /**
     * Emails the invitation, when it is still pending and was last sent at {@code sentAt}; a later sending or a
     * revocation makes an older event send nothing.
     */
    void deliver(UUID invitationId, Instant sentAt);
}
