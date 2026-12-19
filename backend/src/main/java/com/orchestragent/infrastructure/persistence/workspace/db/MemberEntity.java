package com.orchestragent.infrastructure.persistence.workspace.db;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Row of workspace.members. */
@Entity
@Table(schema = "workspace", name = "members")
@IdClass(MemberKey.class)
class MemberEntity extends BaseEntity {

    @Id
    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Id
    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "role", nullable = false)
    private String role;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private Instant joinedAt;

    @Column(name = "last_opened_at")
    private Instant lastOpenedAt;

    protected MemberEntity() {
    }

    Member toDomain() {
        return new Member(new WorkspaceId(workspaceId), new UserId(userId), Role.of(role), joinedAt,
                Optional.ofNullable(lastOpenedAt));
    }
}
