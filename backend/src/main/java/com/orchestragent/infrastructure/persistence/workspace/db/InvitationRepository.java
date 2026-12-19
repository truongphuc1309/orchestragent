package com.orchestragent.infrastructure.persistence.workspace.db;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.repository.IInvitationRepository;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The domain {@link IInvitationRepository} on Spring Data JPA. */
@Repository
@Transactional
class InvitationRepository implements IInvitationRepository {

    private static final String PENDING = InvitationState.PENDING.code();

    private final IInvitationJpaRepository rows;
    private final Clock clock;
    private final CurrentActor actor;

    InvitationRepository(IInvitationJpaRepository rows, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    public void insert(Invitation i) {
        int inserted = rows.insertUnlessPending(i.id(), i.workspaceId().value(), i.email().value(), i.role().code(),
                i.invitedBy().value(), i.sentAt(), i.expiresAt(), clock.instant(), actor.id());
        if (inserted == 0) {
            throw WorkspaceFailures.alreadyPending();
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Invitation> findById(UUID id) {
        return rows.findById(id).map(InvitationEntity::toDomain);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Invitation> lock(UUID id) {
        return rows.lockById(id).map(InvitationEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Invitation> pendingByWorkspace(WorkspaceId workspaceId) {
        return rows.findByWorkspaceIdAndStateOrderBySentAtDesc(workspaceId.value(), PENDING).stream()
                .map(InvitationEntity::toDomain).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Invitation> pendingByEmail(InvitedEmail email) {
        return rows.findByEmailAndState(email.value(), PENDING).stream().map(InvitationEntity::toDomain).toList();
    }

    @Override
    public void resend(UUID id, Instant sentAt, Instant expiresAt) {
        rows.resend(id, sentAt, expiresAt, clock.instant(), actor.id());
    }

    @Override
    public void revoke(UUID id) {
        rows.revoke(id, clock.instant(), actor.id());
    }

    @Override
    public void accept(UUID id, UserId by, Instant at) {
        rows.accept(id, by.value(), at, actor.id());
    }
}
