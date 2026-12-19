package com.orchestragent.application.workspace;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.exception.WorkspaceFailures;
import com.orchestragent.domain.workspace.interfaces.repository.IMemberRepository;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceAccess;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;

/** One primary-key read per call, on purpose not cached (design D3). A member row means the workspace exists. */
public class WorkspaceAccess implements IWorkspaceAccess {

    private final IMemberRepository members;

    public WorkspaceAccess(IMemberRepository members) {
        this.members = members;
    }

    @Override
    public Member require(WorkspaceId workspaceId, UserId userId) {
        return members.find(workspaceId, userId).orElseThrow(WorkspaceFailures::notFound);
    }
}
