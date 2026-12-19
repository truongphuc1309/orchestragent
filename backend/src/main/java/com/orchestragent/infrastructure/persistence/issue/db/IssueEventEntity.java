package com.orchestragent.infrastructure.persistence.issue.db;

import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.IssueEventKind;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/** Row of issue.issue_events; never changed after it was written. */
@Entity
@Table(schema = "issue", name = "issue_events")
class IssueEventEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "issue_id", nullable = false, updatable = false)
    private UUID issueId;

    @Column(name = "kind", nullable = false, updatable = false)
    private String kind;

    @Column(name = "actor_user_id", nullable = false, updatable = false)
    private UUID actorUserId;

    @Column(name = "source", nullable = false, updatable = false)
    private String source;

    @Column(name = "status_from", updatable = false)
    private String statusFrom;

    @Column(name = "status_to", updatable = false)
    private String statusTo;

    @Column(name = "assignee_from", updatable = false)
    private UUID assigneeFrom;

    @Column(name = "assignee_to", updatable = false)
    private UUID assigneeTo;

    protected IssueEventEntity() {
    }

    IssueEvent toDomain() {
        return new IssueEvent(id, new IssueId(issueId), IssueEventKind.valueOf(kind.toUpperCase(Locale.ROOT)),
                new UserId(actorUserId), ChangeSource.valueOf(source.toUpperCase(Locale.ROOT)),
                Optional.ofNullable(statusFrom).map(StatusName::new), Optional.ofNullable(statusTo).map(StatusName::new),
                Optional.ofNullable(assigneeFrom).map(UserId::new), Optional.ofNullable(assigneeTo).map(UserId::new),
                createdAt());
    }
}
