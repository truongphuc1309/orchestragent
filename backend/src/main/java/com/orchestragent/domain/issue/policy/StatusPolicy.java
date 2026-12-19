package com.orchestragent.domain.issue.policy;

import com.orchestragent.domain.workspace.enums.Role;

/**
 * Who may change the statuses of a workspace, and how many there can be (PRD sections 3 and 8.3). The frontend repeats the
 * role rule in {@code features/status/permissions.ts}; this class is the truth.
 */
public final class StatusPolicy {

    public static final int MAX_STATUSES = 20;

    private StatusPolicy() {
    }

    public static boolean canManage(Role role) {
        return role != Role.MEMBER;
    }
}
