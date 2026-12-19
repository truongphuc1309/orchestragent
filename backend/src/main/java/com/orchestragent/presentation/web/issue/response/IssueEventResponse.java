package com.orchestragent.presentation.web.issue.response;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * A line of the activity. {@code kind} "status" fills the two status names, "assignee" the two people (null is nobody);
 * {@code source} is "web" or "cli".
 */
public record IssueEventResponse(UUID id, String kind, ActorResponse actor, String source, String statusFrom,
                                 String statusTo, ActorResponse assigneeFrom, ActorResponse assigneeTo, Instant createdAt) {

    public static IssueEventResponse of(IssueEvent e, Map<UserId, User> people) {
        return new IssueEventResponse(e.id(), e.kind().code(), ActorResponse.person(e.actor(), people),
                e.source().code(), e.statusFrom().map(StatusName::value).orElse(null),
                e.statusTo().map(StatusName::value).orElse(null),
                e.assigneeFrom().map(a -> ActorResponse.person(a, people)).orElse(null),
                e.assigneeTo().map(a -> ActorResponse.person(a, people)).orElse(null), e.at());
    }
}
