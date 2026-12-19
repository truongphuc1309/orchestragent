package com.orchestragent.infrastructure.persistence.workspace.db;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Row of workspace.invitations. */
@Entity
@Table(schema = "workspace", name = "invitations")
class InvitationEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "email", nullable = false, updatable = false)
    private String email;

    @Column(name = "role", nullable = false, updatable = false)
    private String role;

    @Column(name = "invited_by", nullable = false, updatable = false)
    private UUID invitedBy;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "state", nullable = false)
    private String state;

    @Column(name = "accepted_by")
    private UUID acceptedBy;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    protected InvitationEntity() {
    }

    Invitation toDomain() {
        return new Invitation(id, new WorkspaceId(workspaceId), new InvitedEmail(email), Role.of(role),
                new UserId(invitedBy), sentAt, expiresAt, InvitationState.of(state),
                Optional.ofNullable(acceptedBy).map(UserId::new));
    }
}
