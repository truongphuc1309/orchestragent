package com.orchestragent.domain.issue.interfaces.repository;

import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueId;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Issues and their activity. */
public interface IIssueRepository {

    /** Throws {@code status.not_found} when the status was deleted a moment ago. */
    void insert(Issue issue, IssueDescription description);

    Optional<Issue> find(WorkspaceId workspaceId, IssueKey key);

    /**
     * The issue as it is now, kept for the caller until the transaction ends: other changes of it wait, and its project cannot
     * be archived meanwhile. Needs a transaction.
     */
    Optional<Issue> findForChange(WorkspaceId workspaceId, IssueKey key);

    IssueDescription description(IssueId id);

    /**
     * Writes title, status, priority, assignee and, when given, the description. Throws {@code status.not_found} when the
     * status was deleted a moment ago.
     */
    void update(Issue issue, Optional<IssueDescription> description);

    /** Its events go with it. */
    void delete(IssueId id);

    /**
     * At most {@code limit} issues of these projects, the newest update first. An empty set of statuses or priorities does
     * not filter; neither do no assignees together with {@code unassigned} false.
     *
     * @param mine only what is assigned to this person or was created by them
     */
    List<Issue> list(Set<ProjectId> projects, Optional<UserId> mine, Set<StatusId> statuses, Set<UserId> assignees,
                     boolean unassigned, Set<Priority> priorities, int limit);

    void insertEvent(IssueEvent event);

    /** In the order they happened. */
    List<IssueEvent> events(IssueId id);

    /** Moves every issue of one status to another and adds an event to each, in one statement. */
    void moveAll(Status from, Status to, UserId actor, ChangeSource source);

    /** How many issues each project has; projects without issues are left out. */
    Map<ProjectId, Integer> countByProject(WorkspaceId workspaceId);

    /** How many issues each status has, those of archived projects too; statuses without issues are left out. */
    Map<StatusId, Integer> countByStatus(WorkspaceId workspaceId);
}
