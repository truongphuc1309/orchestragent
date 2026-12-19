package com.orchestragent.domain.workspace.policy;

import com.orchestragent.domain.workspace.enums.Role;

/**
 * Who may do what with members (PRD section 3). Owners manage anyone, admins manage members only, members manage
 * nobody; "manage" means change the role of and remove. Only an owner gives the owner or admin role. The frontend
 * repeats this table in {@code features/workspace/permissions.ts}; this class is the truth. The rule that a workspace
 * keeps an owner needs the other members, so the use cases check it.
 */
public final class MemberPolicy {

    private MemberPolicy() {
    }

    /** Change the role of, or remove, someone with this role. */
    public static boolean canManage(Role actor, Role target) {
        return switch (actor) {
            case OWNER -> true;
            case ADMIN -> target == Role.MEMBER;
            case MEMBER -> false;
        };
    }

    /** Give someone this role. */
    public static boolean canGrant(Role actor, Role role) {
        return switch (actor) {
            case OWNER -> true;
            case ADMIN -> role == Role.MEMBER;
            case MEMBER -> false;
        };
    }

    public static boolean canChangeRole(Role actor, Role target, Role newRole) {
        return canManage(actor, target) && canGrant(actor, newRole);
    }

    /** Removing oneself is leaving, which is not this rule. */
    public static boolean canRemove(Role actor, Role target) {
        return canManage(actor, target);
    }

    /** Owners invite admins or members, admins only members; nobody is invited as an owner. */
    public static boolean canInvite(Role actor, Role role) {
        return role != Role.OWNER && actor != Role.MEMBER && canGrant(actor, role);
    }

    /** See, resend and revoke pending invitations. */
    public static boolean canManageInvitations(Role actor) {
        return actor != Role.MEMBER;
    }

    /** Change the workspace's name and picture. */
    public static boolean canEditWorkspace(Role actor) {
        return actor != Role.MEMBER;
    }
}
