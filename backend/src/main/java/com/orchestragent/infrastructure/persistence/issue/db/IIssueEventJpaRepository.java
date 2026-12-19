package com.orchestragent.infrastructure.persistence.issue.db;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of issue.issue_events; used only by {@link IssueRepository}. */
interface IIssueEventJpaRepository extends JpaRepository<IssueEventEntity, UUID> {

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO issue.issue_events (id, issue_id, kind, actor_user_id, source, status_from, status_to,
                                            assignee_from, assignee_to, created_at, created_by, updated_at, updated_by)
            VALUES (:id, :issueId, :kind, :actor, :source, :statusFrom, :statusTo, cast(:assigneeFrom AS uuid),
                    cast(:assigneeTo AS uuid), :at, :by, :at, :by)""",
            nativeQuery = true)
    void insert(@Param("id") UUID id, @Param("issueId") UUID issueId, @Param("kind") String kind,
                @Param("actor") UUID actor, @Param("source") String source, @Param("statusFrom") String statusFrom,
                @Param("statusTo") String statusTo, @Param("assigneeFrom") String assigneeFrom,
                @Param("assigneeTo") String assigneeTo, @Param("at") Instant at, @Param("by") String by);

    List<IssueEventEntity> findByIssueIdOrderByCreatedAtAscIdAsc(UUID issueId);
}
