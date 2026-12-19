package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.List;

/**
 * The counts of the Information page; {@code projects} are the active ones. Areas that do not exist yet answer 0 until they do; {@code owners} are the
 * owners' IDs, oldest member first.
 */
public record WorkspaceOverview(int members, int pendingInvitations, int projects, int archivedProjects,
                                int openIssues, int agents, int machinesOnline, List<UserId> owners) {

    public WorkspaceOverview {
        owners = List.copyOf(owners);
    }
}
