package com.orchestragent.infrastructure.persistence.workspace.db;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of workspace.workspaces; used only by {@link WorkspaceRepository}. */
interface IWorkspaceJpaRepository extends JpaRepository<WorkspaceEntity, UUID> {

    /** Inserts unless the key is taken, in one statement, so two creations with one key cannot both succeed. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO workspace.workspaces (id, key, name, created_at, created_by, updated_at, updated_by)
            VALUES (:id, :key, :name, :now, :by, :now, :by)
            ON CONFLICT ON CONSTRAINT workspaces_key_unique DO NOTHING""",
            nativeQuery = true)
    int insertUnlessKeyTaken(@Param("id") UUID id, @Param("key") String key, @Param("name") String name,
                             @Param("now") Instant now, @Param("by") String by);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from WorkspaceEntity w where w.id = :id")
    Optional<WorkspaceEntity> lockById(@Param("id") UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update WorkspaceEntity w set w.name = :name, w.updatedAt = :now, w.updatedBy = :by where w.id = :id")
    int rename(@Param("id") UUID id, @Param("name") String name, @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update WorkspaceEntity w set w.avatarId = :avatarId, w.avatarType = :avatarType, w.updatedAt = :now,
                   w.updatedBy = :by
            where w.id = :id""")
    int updateAvatar(@Param("id") UUID id, @Param("avatarId") UUID avatarId, @Param("avatarType") String avatarType,
                     @Param("now") Instant now, @Param("by") String by);
}
