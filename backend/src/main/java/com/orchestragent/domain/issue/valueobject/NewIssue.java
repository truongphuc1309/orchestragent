package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Optional;

/** What a person gives for a new issue. Without a status it gets the first one of To do. */
public record NewIssue(ProjectKey project, IssueTitle title, IssueDescription description, Optional<StatusId> status,
                       Priority priority, Optional<UserId> assignee) {
}
