package com.orchestragent.domain.issue.policy;

import com.orchestragent.domain.workspace.enums.Role;

/**
 * Who may create, edit, archive and restore projects (PRD section 3). The frontend repeats this in
 * {@code features/project/permissions.ts}; this class is the truth.
 */
public final class ProjectPolicy {

    private ProjectPolicy() {
    }

    public static boolean canManage(Role role) {
        return role != Role.MEMBER;
    }
}
