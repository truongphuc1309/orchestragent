package com.orchestragent.domain.issue.policy;

import com.orchestragent.domain.workspace.enums.Role;

/**
 * Who may delete an issue (PRD section 8.1; every member may create and edit), and how long a list can be. The frontend
 * repeats the rule in {@code features/issue/permissions.ts}; this class is the truth.
 */
public final class IssuePolicy {

    /** The most issues in one list. */
    public static final int MAX_LISTED = 500;

    private IssuePolicy() {
    }

    public static boolean canDelete(Role role, boolean isCreator) {
        return isCreator || role != Role.MEMBER;
    }
}
