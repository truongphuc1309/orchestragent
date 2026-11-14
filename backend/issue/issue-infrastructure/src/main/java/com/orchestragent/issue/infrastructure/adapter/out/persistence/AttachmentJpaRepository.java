package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface AttachmentJpaRepository extends JpaRepository<AttachmentEntity, UUID> {

    Optional<AttachmentEntity> findByWorkspaceIdAndIssueIdAndId(UUID workspaceId, UUID issueId, UUID id);

    List<AttachmentEntity> findByWorkspaceIdAndIssueIdAndStagedFalseOrderByCreatedAtAscIdAsc(
            UUID workspaceId, UUID issueId);

    List<AttachmentEntity> findByWorkspaceIdAndIssueIdAndStagedTrueAndIdIn(
            UUID workspaceId, UUID issueId, Collection<UUID> ids);

    List<AttachmentEntity> findByTaskIdAndStagedTrueOrderByCreatedAtAscIdAsc(UUID taskId);

    int countByWorkspaceIdAndIssueId(UUID workspaceId, UUID issueId);

    int countByTaskIdAndStagedTrue(UUID taskId);

    List<AttachmentEntity> findByStagedTrueAndCreatedAtBefore(Instant cutoff);
}
