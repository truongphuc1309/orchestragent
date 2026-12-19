package com.orchestragent.infrastructure.persistence.issue.db;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of issue.projects; used by {@link ProjectRepository} and {@link ProjectCounter}. */
interface IProjectJpaRepository extends JpaRepository<ProjectEntity, UUID> {

    /** Inserts unless the key is taken, in one statement, so two creations with one key cannot both succeed. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO issue.projects (id, workspace_id, key, name, description, created_at, created_by, updated_at,
                                        updated_by)
            VALUES (:id, :workspaceId, :key, :name, :description, :now, :by, :now, :by)
            ON CONFLICT ON CONSTRAINT projects_key_unique DO NOTHING""",
            nativeQuery = true)
    int insertUnlessKeyTaken(@Param("id") UUID id, @Param("workspaceId") UUID workspaceId, @Param("key") String key,
                             @Param("name") String name, @Param("description") String description,
                             @Param("now") Instant now, @Param("by") String by);

    Optional<ProjectEntity> findByWorkspaceIdAndKey(UUID workspaceId, String key);

    List<ProjectEntity> findByWorkspaceId(UUID workspaceId);

    int countByWorkspaceIdAndArchivedAtIsNull(UUID workspaceId);

    int countByWorkspaceIdAndArchivedAtIsNotNull(UUID workspaceId);

    /** Null leaves a column as it is. An archived project is not changed, also when it is archived at this moment. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ProjectEntity p set p.name = coalesce(:name, p.name),
                   p.description = coalesce(:description, p.description), p.updatedAt = :now, p.updatedBy = :by
            where p.workspaceId = :workspaceId and p.key = :key and p.archivedAt is null""")
    int editActive(@Param("workspaceId") UUID workspaceId, @Param("key") String key, @Param("name") String name,
                   @Param("description") String description, @Param("now") Instant now, @Param("by") String by);

    /** Changes the row and gives back the number in one statement, so no two issues get the same one. */
    @Query(value = """
            UPDATE issue.projects SET next_issue_number = next_issue_number + 1, updated_at = :now, updated_by = :by
            WHERE workspace_id = :workspaceId AND key = :key AND archived_at IS NULL
            RETURNING next_issue_number - 1""",
            nativeQuery = true)
    Optional<Integer> takeIssueNumber(@Param("workspaceId") UUID workspaceId, @Param("key") String key,
                                      @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ProjectEntity p set p.archivedAt = :at, p.updatedAt = :now, p.updatedBy = :by
            where p.workspaceId = :workspaceId and p.key = :key and p.archivedAt is null""")
    int archive(@Param("workspaceId") UUID workspaceId, @Param("key") String key, @Param("at") Instant at,
                @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ProjectEntity p set p.archivedAt = null, p.updatedAt = :now, p.updatedBy = :by
            where p.workspaceId = :workspaceId and p.key = :key and p.archivedAt is not null""")
    int restore(@Param("workspaceId") UUID workspaceId, @Param("key") String key, @Param("now") Instant now,
                @Param("by") String by);
}
