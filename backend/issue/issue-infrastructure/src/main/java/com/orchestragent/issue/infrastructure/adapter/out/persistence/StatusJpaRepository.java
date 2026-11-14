package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface StatusJpaRepository extends JpaRepository<StatusEntity, UUID> {

    Optional<StatusEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    List<StatusEntity> findByWorkspaceIdOrderByPositionAsc(UUID workspaceId);

    /** {@code except} is never null: pass an ID that matches nothing to exclude no status. */
    @Query("""
            select count(s) > 0 from StatusEntity s
            where s.workspaceId = :workspaceId and lower(s.name) = lower(:name)
              and s.id <> :except
            """)
    boolean nameExists(
            @Param("workspaceId") UUID workspaceId, @Param("name") String name, @Param("except") UUID except);
}
