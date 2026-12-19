package com.orchestragent.domain.workspace.entity;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.policy.InvitationLimits;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * An email invitation to a workspace. It is valid for {@link InvitationLimits#VALIDITY} after it was last sent; an
 * expired invitation stays pending until it is resent or revoked.
 */
public record Invitation(UUID id, WorkspaceId workspaceId, InvitedEmail email, Role role, UserId invitedBy,
                         Instant sentAt, Instant expiresAt, InvitationState state, Optional<UserId> acceptedBy) {

    public Invitation {
        Objects.requireNonNull(id);
        Objects.requireNonNull(workspaceId);
        Objects.requireNonNull(email);
        Objects.requireNonNull(role);
        Objects.requireNonNull(invitedBy);
        Objects.requireNonNull(sentAt);
        Objects.requireNonNull(expiresAt);
        Objects.requireNonNull(state);
        Objects.requireNonNull(acceptedBy);
        if (role == Role.OWNER) {
            throw new IllegalArgumentException("Nobody is invited as an owner");
        }
    }

    /** A new invitation, sent now. */
    public static Invitation create(UUID id, WorkspaceId workspaceId, InvitedEmail email, Role role, UserId by,
                                    Instant now) {
        return new Invitation(id, workspaceId, email, role, by, now, now.plus(InvitationLimits.VALIDITY),
                InvitationState.PENDING, Optional.empty());
    }

    public boolean isPending() {
        return state == InvitationState.PENDING;
    }

    /** Pending and past its expiry date (the expiry instant itself is already expired). */
    public boolean isExpired(Instant now) {
        return isPending() && !now.isBefore(expiresAt);
    }

    /** Pending and not expired: the link works. */
    public boolean isUsable(Instant now) {
        return isPending() && now.isBefore(expiresAt);
    }

    /** Sent again now: valid for the whole period again. */
    public Invitation resent(Instant now) {
        return new Invitation(id, workspaceId, email, role, invitedBy, now, now.plus(InvitationLimits.VALIDITY), state,
                acceptedBy);
    }
}
