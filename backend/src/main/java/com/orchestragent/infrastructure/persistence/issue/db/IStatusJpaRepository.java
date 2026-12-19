package com.orchestragent.infrastructure.persistence.issue.db;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of issue.statuses; used only by {@link StatusRepository}. */
interface IStatusJpaRepository extends JpaRepository<StatusEntity, UUID> {

    /**
     * Waits for the lock and holds it until the transaction ends. An advisory lock, because at the first use there is no
     * row to lock. The cast gives Hibernate a type it can read.
     */
    @Query(value = "SELECT cast(pg_advisory_xact_lock(hashtextextended(:name, 0)) AS text)", nativeQuery = true)
    String lock(@Param("name") String name);

    /** FOR UPDATE, because the foreign key of a new issue takes a lock that only this one stops. */
    @Query(value = "SELECT cast(id AS text) FROM issue.statuses WHERE id = :id FOR UPDATE", nativeQuery = true)
    String lockForDelete(@Param("id") UUID id);

    List<StatusEntity> findByWorkspaceId(UUID workspaceId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO issue.statuses (id, workspace_id, name, color, category, position, created_at, created_by,
                                        updated_at, updated_by)
            VALUES (:id, :workspaceId, :name, :color, :category, :position, :now, :by, :now, :by)""",
            nativeQuery = true)
    void insert(@Param("id") UUID id, @Param("workspaceId") UUID workspaceId, @Param("name") String name,
                @Param("color") String color, @Param("category") String category, @Param("position") int position,
                @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update StatusEntity s set s.name = :name, s.color = :color, s.category = :category, s.position = :position,
                   s.updatedAt = :now, s.updatedBy = :by
            where s.id = :id""")
    void update(@Param("id") UUID id, @Param("name") String name, @Param("color") String color,
                @Param("category") String category, @Param("position") int position, @Param("now") Instant now,
                @Param("by") String by);
}
