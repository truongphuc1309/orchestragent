package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Set;

/**
 * Which issues a list shows. An empty set does not filter; several values of one set widen, several sets narrow. Without
 * {@code projects} the list covers every active project; an archived one must be named.
 *
 * @param mine       only what is assigned to the caller or was created by them
 * @param unassigned also issues without an assignee, next to those of {@code assignees}
 */
public record IssueFilter(boolean mine, Set<ProjectKey> projects, Set<StatusId> statuses, Set<UserId> assignees,
                          boolean unassigned, Set<Priority> priorities) {

    public IssueFilter {
        projects = Set.copyOf(projects);
        statuses = Set.copyOf(statuses);
        assignees = Set.copyOf(assignees);
        priorities = Set.copyOf(priorities);
    }
}
