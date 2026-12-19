package com.orchestragent.domain.issue.interfaces.service;

import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.valueobject.IssueDetails;
import com.orchestragent.domain.issue.valueobject.IssueEdit;
import com.orchestragent.domain.issue.valueobject.IssueFilter;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueList;
import com.orchestragent.domain.issue.valueobject.IssueView;
import com.orchestragent.domain.issue.valueobject.NewIssue;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;

/**
 * Issues of a workspace, for every member. Outsiders get {@code workspace.not_found}; changes in an archived project
 * {@code project.archived}.
 */
public interface IIssueService {

    /** At most {@code IssuePolicy.MAX_LISTED}. */
    IssueList list(UserId caller, WorkspaceId workspaceId, IssueFilter filter);

    IssueDetails get(UserId caller, WorkspaceId workspaceId, IssueKey key);

    IssueView create(UserId caller, WorkspaceId workspaceId, NewIssue issue);

    /** Adds a line to the activity for a changed status and for a changed assignee. */
    IssueView edit(UserId caller, WorkspaceId workspaceId, IssueKey key, IssueEdit edit, ChangeSource source);

    /** For the creator, admins and owners; {@code issue.forbidden} for others. */
    void delete(UserId caller, WorkspaceId workspaceId, IssueKey key);
}
