package com.orchestragent.presentation.web.workspace.response;

import java.util.List;

/** The counts of the Information page. Areas not built yet answer 0. */
public record OverviewResponse(int members, int pendingInvitations, int projects, int openIssues, int agents,
                               int machinesOnline, List<PersonResponse> owners) {
}
