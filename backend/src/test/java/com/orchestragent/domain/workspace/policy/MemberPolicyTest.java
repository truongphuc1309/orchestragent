package com.orchestragent.domain.workspace.policy;

import static com.orchestragent.domain.workspace.enums.Role.ADMIN;
import static com.orchestragent.domain.workspace.enums.Role.MEMBER;
import static com.orchestragent.domain.workspace.enums.Role.OWNER;
import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.workspace.enums.Role;
import org.junit.jupiter.api.Test;

/**
 * The whole truth table, written by hand. frontend/__tests__/features/workspace/permissions.test.ts holds the same
 * rows; change both together.
 */
class MemberPolicyTest {

    /** actor, target, new role, allowed. */
    private static final Object[][] CHANGE_ROLE = {
            {OWNER, OWNER, OWNER, true}, {OWNER, OWNER, ADMIN, true}, {OWNER, OWNER, MEMBER, true},
            {OWNER, ADMIN, OWNER, true}, {OWNER, ADMIN, ADMIN, true}, {OWNER, ADMIN, MEMBER, true},
            {OWNER, MEMBER, OWNER, true}, {OWNER, MEMBER, ADMIN, true}, {OWNER, MEMBER, MEMBER, true},
            {ADMIN, OWNER, OWNER, false}, {ADMIN, OWNER, ADMIN, false}, {ADMIN, OWNER, MEMBER, false},
            {ADMIN, ADMIN, OWNER, false}, {ADMIN, ADMIN, ADMIN, false}, {ADMIN, ADMIN, MEMBER, false},
            {ADMIN, MEMBER, OWNER, false}, {ADMIN, MEMBER, ADMIN, false}, {ADMIN, MEMBER, MEMBER, true},
            {MEMBER, OWNER, OWNER, false}, {MEMBER, OWNER, ADMIN, false}, {MEMBER, OWNER, MEMBER, false},
            {MEMBER, ADMIN, OWNER, false}, {MEMBER, ADMIN, ADMIN, false}, {MEMBER, ADMIN, MEMBER, false},
            {MEMBER, MEMBER, OWNER, false}, {MEMBER, MEMBER, ADMIN, false}, {MEMBER, MEMBER, MEMBER, false},
    };

    /** actor, target, allowed. */
    private static final Object[][] REMOVE = {
            {OWNER, OWNER, true}, {OWNER, ADMIN, true}, {OWNER, MEMBER, true},
            {ADMIN, OWNER, false}, {ADMIN, ADMIN, false}, {ADMIN, MEMBER, true},
            {MEMBER, OWNER, false}, {MEMBER, ADMIN, false}, {MEMBER, MEMBER, false},
    };

    /** actor, invited role, allowed. */
    private static final Object[][] INVITE = {
            {OWNER, OWNER, false}, {OWNER, ADMIN, true}, {OWNER, MEMBER, true},
            {ADMIN, OWNER, false}, {ADMIN, ADMIN, false}, {ADMIN, MEMBER, true},
            {MEMBER, OWNER, false}, {MEMBER, ADMIN, false}, {MEMBER, MEMBER, false},
    };

    @Test
    void changingARole() {
        for (Object[] row : CHANGE_ROLE) {
            assertThat(MemberPolicy.canChangeRole((Role) row[0], (Role) row[1], (Role) row[2]))
                    .as("%s changes %s to %s", row[0], row[1], row[2]).isEqualTo(row[3]);
        }
    }

    @Test
    void removingSomeone() {
        for (Object[] row : REMOVE) {
            assertThat(MemberPolicy.canRemove((Role) row[0], (Role) row[1]))
                    .as("%s removes %s", row[0], row[1]).isEqualTo(row[2]);
        }
    }

    @Test
    void invitingSomeone() {
        for (Object[] row : INVITE) {
            assertThat(MemberPolicy.canInvite((Role) row[0], (Role) row[1]))
                    .as("%s invites as %s", row[0], row[1]).isEqualTo(row[2]);
        }
    }

    @Test
    void ownersAndAdminsHandleInvitationsAndTheWorkspace() {
        assertThat(MemberPolicy.canManageInvitations(OWNER)).isTrue();
        assertThat(MemberPolicy.canManageInvitations(ADMIN)).isTrue();
        assertThat(MemberPolicy.canManageInvitations(MEMBER)).isFalse();
        assertThat(MemberPolicy.canEditWorkspace(OWNER)).isTrue();
        assertThat(MemberPolicy.canEditWorkspace(ADMIN)).isTrue();
        assertThat(MemberPolicy.canEditWorkspace(MEMBER)).isFalse();
    }
}
