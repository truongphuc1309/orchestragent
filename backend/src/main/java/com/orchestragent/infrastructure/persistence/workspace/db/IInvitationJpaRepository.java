package com.orchestragent.infrastructure.persistence.workspace.db;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of workspace.invitations; used only by {@link InvitationRepository}. */
interface IInvitationJpaRepository extends JpaRepository<InvitationEntity, UUID> {

    /** Inserts unless the address has a pending invitation in the workspace, also one inserted at the same moment. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO workspace.invitations (id, workspace_id, email, role, invited_by, sent_at, expires_at, state,
                                               created_at, created_by, updated_at, updated_by)
            VALUES (:id, :workspaceId, :email, :role, :invitedBy, :sentAt, :expiresAt, 'pending', :now, :by, :now, :by)
            ON CONFLICT (workspace_id, email) WHERE state = 'pending' DO NOTHING""",
            nativeQuery = true)
    int insertUnlessPending(@Param("id") UUID id, @Param("workspaceId") UUID workspaceId, @Param("email") String email,
                            @Param("role") String role, @Param("invitedBy") UUID invitedBy,
                            @Param("sentAt") Instant sentAt, @Param("expiresAt") Instant expiresAt,
                            @Param("now") Instant now, @Param("by") String by);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from InvitationEntity i where i.id = :id")
    Optional<InvitationEntity> lockById(@Param("id") UUID id);

    List<InvitationEntity> findByWorkspaceIdAndStateOrderBySentAtDesc(UUID workspaceId, String state);

    List<InvitationEntity> findByEmailAndState(String email, String state);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update InvitationEntity i set i.sentAt = :sentAt, i.expiresAt = :expiresAt, i.updatedAt = :now,
                   i.updatedBy = :by
            where i.id = :id""")
    int resend(@Param("id") UUID id, @Param("sentAt") Instant sentAt, @Param("expiresAt") Instant expiresAt,
               @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update InvitationEntity i set i.state = 'revoked', i.updatedAt = :now, i.updatedBy = :by
            where i.id = :id and i.state = 'pending'""")
    int revoke(@Param("id") UUID id, @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update InvitationEntity i set i.state = 'accepted', i.acceptedBy = :by, i.acceptedAt = :at,
                   i.updatedAt = :at, i.updatedBy = :actor
            where i.id = :id and i.state = 'pending'""")
    int accept(@Param("id") UUID id, @Param("by") UUID by, @Param("at") Instant at, @Param("actor") String actor);
}
