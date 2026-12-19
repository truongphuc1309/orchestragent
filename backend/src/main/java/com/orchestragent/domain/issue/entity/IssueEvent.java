package com.orchestragent.domain.issue.entity;

import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.IssueEventKind;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * A line of an issue's activity: a change of its status (by the names the statuses had then) or of its assignee (empty is
 * nobody). Only the two values of its kind are filled.
 */
public record IssueEvent(UUID id, IssueId issueId, IssueEventKind kind, UserId actor, ChangeSource source,
                         Optional<StatusName> statusFrom, Optional<StatusName> statusTo, Optional<UserId> assigneeFrom,
                         Optional<UserId> assigneeTo, Instant at) {

    public IssueEvent {
        Objects.requireNonNull(id);
        Objects.requireNonNull(issueId);
        Objects.requireNonNull(kind);
        Objects.requireNonNull(actor);
        Objects.requireNonNull(source);
        Objects.requireNonNull(statusFrom);
        Objects.requireNonNull(statusTo);
        Objects.requireNonNull(assigneeFrom);
        Objects.requireNonNull(assigneeTo);
        Objects.requireNonNull(at);
    }

    public static IssueEvent moved(UUID id, IssueId issueId, UserId actor, ChangeSource source, StatusName from,
                                   StatusName to, Instant at) {
        return new IssueEvent(id, issueId, IssueEventKind.STATUS, actor, source, Optional.of(from), Optional.of(to),
                Optional.empty(), Optional.empty(), at);
    }

    public static IssueEvent assigned(UUID id, IssueId issueId, UserId actor, ChangeSource source, Optional<UserId> from,
                                      Optional<UserId> to, Instant at) {
        return new IssueEvent(id, issueId, IssueEventKind.ASSIGNEE, actor, source, Optional.empty(), Optional.empty(),
                from, to, at);
    }
}
