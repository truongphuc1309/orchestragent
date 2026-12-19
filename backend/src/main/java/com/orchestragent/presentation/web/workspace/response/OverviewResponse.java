package com.orchestragent.presentation.web.workspace.response;

import java.util.List;

/** The counts of the Information page; {@code projects} are the active ones. Areas not built yet answer 0. */
public record OverviewResponse(int members, int pendingInvitations, int projects, int archivedProjects,
                               int openIssues, int agents, int machinesOnline, List<PersonResponse> owners) {
}
