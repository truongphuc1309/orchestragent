package com.orchestragent.presentation.daemon.response;

import java.util.List;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record WorkspaceOverviewResponse(int members, int pendingInvitations, int projects, int openIssues, int agents,
                                        int machinesOnline, List<WorkspaceOwnerResponse> owners) {
}
