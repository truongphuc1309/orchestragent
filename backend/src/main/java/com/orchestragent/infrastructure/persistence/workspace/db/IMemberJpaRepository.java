package com.orchestragent.infrastructure.persistence.workspace.db;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of workspace.members; used only by {@link MemberRepository}. */
interface IMemberJpaRepository extends JpaRepository<MemberEntity, MemberKey> {

    List<MemberEntity> findByWorkspaceId(UUID workspaceId);

    List<MemberEntity> findByUserId(UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO workspace.members (workspace_id, user_id, role, joined_at, last_opened_at, created_at, created_by,
                                           updated_at, updated_by)
            VALUES (:workspaceId, :userId, :role, :joinedAt, :lastOpenedAt, :now, :by, :now, :by)
            ON CONFLICT (workspace_id, user_id) DO NOTHING""",
            nativeQuery = true)
    int insertUnlessMember(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId,
                           @Param("role") String role, @Param("joinedAt") Instant joinedAt,
                           @Param("lastOpenedAt") Instant lastOpenedAt, @Param("now") Instant now,
                           @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update MemberEntity m set m.role = :role, m.updatedAt = :now, m.updatedBy = :by
            where m.workspaceId = :workspaceId and m.userId = :userId""")
    int updateRole(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId, @Param("role") String role,
                   @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from MemberEntity m where m.workspaceId = :workspaceId and m.userId = :userId")
    int deleteMember(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId);

    /** Not a change of the member's details, so the audit columns stay as they are. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update MemberEntity m set m.lastOpenedAt = :at
            where m.workspaceId = :workspaceId and m.userId = :userId""")
    int markOpened(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId, @Param("at") Instant at);
}
