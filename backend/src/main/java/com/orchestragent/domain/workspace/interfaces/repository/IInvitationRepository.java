package com.orchestragent.domain.workspace.interfaces.repository;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Email invitations. */
public interface IInvitationRepository {

    /** Throws {@code invitation.already_pending} when the address has a pending one here, also one saved at once. */
    void insert(Invitation invitation);

    Optional<Invitation> findById(UUID id);

    /** Locks the invitation's row until the transaction ends. Needs a transaction. */
    Optional<Invitation> lock(UUID id);

    /** Pending invitations of the workspace, expired ones included, newest first. */
    List<Invitation> pendingByWorkspace(WorkspaceId workspaceId);

    /** Pending invitations for this address in every workspace, expired ones included. */
    List<Invitation> pendingByEmail(InvitedEmail email);

    void resend(UUID id, Instant sentAt, Instant expiresAt);

    void revoke(UUID id);

    void accept(UUID id, UserId by, Instant at);
}
