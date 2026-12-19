package com.orchestragent.presentation.web.issue.response;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.valueobject.IssueView;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** An issue as lists show it. {@code assignee} is null for nobody. */
public record IssueResponse(UUID id, String key, String title, IssueProjectResponse project, IssueStatusResponse status,
                            String priority, ActorResponse assignee, ActorResponse creator, Instant createdAt,
                            Instant updatedAt) {

    public static IssueResponse of(IssueView view, Map<UserId, User> people) {
        Issue i = view.issue();
        Project p = view.project();
        Status s = view.status();
        return new IssueResponse(i.id().value(), i.key().value(), i.title().value(),
                new IssueProjectResponse(p.key().value(), p.name().value(), p.isArchived()),
                new IssueStatusResponse(s.id().value(), s.name().value(), s.color().code(), s.category().code()),
                i.priority().code(), i.assignee().map(a -> ActorResponse.person(a, people)).orElse(null),
                ActorResponse.person(i.creator(), people), i.createdAt(), i.updatedAt());
    }
}
