package com.orchestragent.infrastructure.persistence.issue.db;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of issue.issues; used only by {@link IssueRepository}. */
interface IIssueJpaRepository extends JpaRepository<IssueEntity, UUID>, JpaSpecificationExecutor<IssueEntity> {

    /** A row of a count: the project or status, and its number of issues. */
    interface ICount {
        UUID getId();

        int getIssues();
    }

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO issue.issues (id, workspace_id, project_id, key, title, description, status_id, priority,
                                      assignee_user_id, creator_user_id, created_at, created_by, updated_at, updated_by)
            VALUES (:id, :workspaceId, :projectId, :key, :title, :description, :statusId, :priority,
                    cast(:assignee AS uuid), :creator, :at, :by, :at, :by)""",
            nativeQuery = true)
    void insert(@Param("id") UUID id, @Param("workspaceId") UUID workspaceId, @Param("projectId") UUID projectId,
                @Param("key") String key, @Param("title") String title, @Param("description") String description,
                @Param("statusId") UUID statusId, @Param("priority") String priority,
                @Param("assignee") String assignee, @Param("creator") UUID creator, @Param("at") Instant at,
                @Param("by") String by);

    Optional<IssueEntity> findByWorkspaceIdAndKey(UUID workspaceId, String key);

    /** Archiving the project has to wait until the transaction ends; other issues of it can still be changed. */
    @Query(value = """
            SELECT cast(p.id AS text) FROM issue.projects p JOIN issue.issues i ON i.project_id = p.id
            WHERE i.workspace_id = :workspaceId AND i.key = :key FOR SHARE OF p""", nativeQuery = true)
    Optional<String> lockProjectOf(@Param("workspaceId") UUID workspaceId, @Param("key") String key);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from IssueEntity i where i.workspaceId = :workspaceId and i.key = :key")
    Optional<IssueEntity> findAndLock(@Param("workspaceId") UUID workspaceId, @Param("key") String key);

    @Query(value = "SELECT description FROM issue.issues WHERE id = :id", nativeQuery = true)
    String description(@Param("id") UUID id);

    /** Null as the description leaves it as it is. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE issue.issues SET title = :title, status_id = :statusId, priority = :priority,
                   assignee_user_id = cast(:assignee AS uuid),
                   description = coalesce(cast(:description AS text), description), updated_at = :now, updated_by = :by
            WHERE id = :id""",
            nativeQuery = true)
    void update(@Param("id") UUID id, @Param("title") String title, @Param("statusId") UUID statusId,
                @Param("priority") String priority, @Param("assignee") String assignee,
                @Param("description") String description, @Param("now") Instant now, @Param("by") String by);

    /** One statement, so that the issues that get an event are exactly those that moved. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            WITH moved AS (
                UPDATE issue.issues SET status_id = :to, updated_at = :now, updated_by = :by
                WHERE status_id = :from RETURNING id)
            INSERT INTO issue.issue_events (id, issue_id, kind, actor_user_id, source, status_from, status_to,
                                            created_at, created_by, updated_at, updated_by)
            SELECT gen_random_uuid(), moved.id, 'status', :actor, :source, :fromName, :toName, :now, :by, :now, :by
            FROM moved""",
            nativeQuery = true)
    void moveAll(@Param("from") UUID from, @Param("fromName") String fromName, @Param("to") UUID to,
                 @Param("toName") String toName, @Param("actor") UUID actor, @Param("source") String source,
                 @Param("now") Instant now, @Param("by") String by);

    @Query("""
            select i.projectId as id, cast(count(i) as integer) as issues from IssueEntity i
            where i.workspaceId = :workspaceId group by i.projectId""")
    List<ICount> countByProject(@Param("workspaceId") UUID workspaceId);

    @Query("""
            select i.statusId as id, cast(count(i) as integer) as issues from IssueEntity i
            where i.workspaceId = :workspaceId group by i.statusId""")
    List<ICount> countByStatus(@Param("workspaceId") UUID workspaceId);

    /** Not in the category Done, and in an active project: what All issues shows as still to do. */
    @Query(value = """
            SELECT count(*) FROM issue.issues i
            JOIN issue.projects p ON p.id = i.project_id AND p.archived_at IS NULL
            JOIN issue.statuses s ON s.id = i.status_id AND s.category <> 'done'
            WHERE i.workspace_id = :workspaceId""", nativeQuery = true)
    int countOpen(@Param("workspaceId") UUID workspaceId);
}
