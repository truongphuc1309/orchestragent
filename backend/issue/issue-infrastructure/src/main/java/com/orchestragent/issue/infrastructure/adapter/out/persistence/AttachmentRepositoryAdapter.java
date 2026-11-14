package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.issue.domain.CommentId;
import com.orchestragent.issue.domain.IssueId;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
class AttachmentRepositoryAdapter implements AttachmentRepository {

    private final AttachmentJpaRepository jpa;

    AttachmentRepositoryAdapter(AttachmentJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(Attachment attachment) {
        jpa.save(new AttachmentEntity(
                attachment.id().value(),
                attachment.workspaceId(),
                attachment.issueId().value(),
                attachment.commentId() == null ? null : attachment.commentId().value(),
                attachment.uploader().type().code(),
                attachment.uploader().id(),
                attachment.taskId(),
                attachment.fileName(),
                attachment.sizeBytes(),
                attachment.isStaged(),
                attachment.createdAt()));
    }

    @Override
    public Optional<Attachment> find(UUID workspaceId, IssueId issueId, AttachmentId id) {
        return jpa.findByWorkspaceIdAndIssueIdAndId(workspaceId, issueId.value(), id.value())
                .map(AttachmentRepositoryAdapter::toDomain);
    }

    @Override
    public List<Attachment> findAttached(UUID workspaceId, IssueId issueId) {
        return jpa.findByWorkspaceIdAndIssueIdAndStagedFalseOrderByCreatedAtAscIdAsc(workspaceId, issueId.value())
                .stream()
                .map(AttachmentRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public List<Attachment> findStagedByIds(UUID workspaceId, IssueId issueId, Collection<AttachmentId> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return jpa
                .findByWorkspaceIdAndIssueIdAndStagedTrueAndIdIn(
                        workspaceId, issueId.value(), ids.stream().map(AttachmentId::value).toList())
                .stream()
                .map(AttachmentRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public List<Attachment> findStagedByTask(UUID taskId) {
        return jpa.findByTaskIdAndStagedTrueOrderByCreatedAtAscIdAsc(taskId).stream()
                .map(AttachmentRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    public int countByIssue(UUID workspaceId, IssueId issueId) {
        return jpa.countByWorkspaceIdAndIssueId(workspaceId, issueId.value());
    }

    @Override
    public int countStagedByTask(UUID taskId) {
        return jpa.countByTaskIdAndStagedTrue(taskId);
    }

    @Override
    public void delete(AttachmentId id) {
        jpa.deleteById(id.value());
    }

    @Override
    public List<Attachment> deleteStagedCreatedBefore(Instant cutoff) {
        List<AttachmentEntity> expired = jpa.findByStagedTrueAndCreatedAtBefore(cutoff);
        jpa.deleteAll(expired);
        return expired.stream().map(AttachmentRepositoryAdapter::toDomain).toList();
    }

    private static Attachment toDomain(AttachmentEntity entity) {
        return new Attachment(
                new AttachmentId(entity.getId()),
                entity.getWorkspaceId(),
                new IssueId(entity.getIssueId()),
                entity.getCommentId() == null ? null : new CommentId(entity.getCommentId()),
                new Actor(ActorType.fromCode(entity.getUploaderType()), entity.getUploaderId()),
                entity.getTaskId(),
                entity.getFileName(),
                entity.getSizeBytes(),
                entity.isStaged(),
                entity.getCreatedAt());
    }
}
