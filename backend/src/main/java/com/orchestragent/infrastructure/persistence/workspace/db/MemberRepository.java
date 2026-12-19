package com.orchestragent.infrastructure.persistence.workspace.db;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The domain {@link IMemberRepository} on Spring Data JPA. */
@Repository
@Transactional
class MemberRepository implements IMemberRepository {

    private final IMemberJpaRepository rows;
    private final Clock clock;
    private final CurrentActor actor;

    MemberRepository(IMemberJpaRepository rows, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    public boolean insert(Member member) {
        return rows.insertUnlessMember(member.workspaceId().value(), member.userId().value(), member.role().code(),
                member.joinedAt(), member.lastOpenedAt().orElse(null), clock.instant(), actor.id()) == 1;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Member> find(WorkspaceId workspaceId, UserId userId) {
        return rows.findById(new MemberKey(workspaceId.value(), userId.value())).map(MemberEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Member> listByWorkspace(WorkspaceId workspaceId) {
        return rows.findByWorkspaceId(workspaceId.value()).stream().map(MemberEntity::toDomain).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Member> listByUser(UserId userId) {
        return rows.findByUserId(userId.value()).stream().map(MemberEntity::toDomain).toList();
    }

    @Override
    public void updateRole(WorkspaceId workspaceId, UserId userId, Role role) {
        rows.updateRole(workspaceId.value(), userId.value(), role.code(), clock.instant(), actor.id());
    }

    @Override
    public void delete(WorkspaceId workspaceId, UserId userId) {
        rows.deleteMember(workspaceId.value(), userId.value());
    }

    @Override
    public void markOpened(WorkspaceId workspaceId, UserId userId, Instant at) {
        rows.markOpened(workspaceId.value(), userId.value(), at);
    }
}
