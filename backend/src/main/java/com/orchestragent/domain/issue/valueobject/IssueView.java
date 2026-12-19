package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;

/** An issue with the project and the status it refers to. */
public record IssueView(Issue issue, Project project, Status status) {
}
