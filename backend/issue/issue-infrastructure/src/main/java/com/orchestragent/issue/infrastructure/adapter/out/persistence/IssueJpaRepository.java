package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface IssueJpaRepository extends JpaRepository<IssueEntity, UUID>, JpaSpecificationExecutor<IssueEntity> {

    Optional<IssueEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    Optional<IssueEntity> findByWorkspaceIdAndProjectIdAndNumber(UUID workspaceId, UUID projectId, int number);

    List<IssueEntity> findByWorkspaceIdAndStatusIdOrderByPositionAscCreatedAtAsc(UUID workspaceId, UUID statusId);

    @Query("select max(i.position) from IssueEntity i where i.workspaceId = :workspaceId and i.statusId = :statusId")
    Optional<Double> maxPosition(@Param("workspaceId") UUID workspaceId, @Param("statusId") UUID statusId);

    @Query("select i.statusId, count(i) from IssueEntity i where i.workspaceId = :workspaceId group by i.statusId")
    List<Object[]> countByStatus(@Param("workspaceId") UUID workspaceId);
}
