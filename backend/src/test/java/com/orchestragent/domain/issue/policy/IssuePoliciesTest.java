package com.orchestragent.domain.issue.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.workspace.enums.Role;
import org.junit.jupiter.api.Test;

/** PRD section 3; the tests of the frontend's permissions hold the same tables. */
class IssuePoliciesTest {

    @Test
    void ownersAndAdminsManageProjects() {
        assertThat(ProjectPolicy.canManage(Role.OWNER)).isTrue();
        assertThat(ProjectPolicy.canManage(Role.ADMIN)).isTrue();
        assertThat(ProjectPolicy.canManage(Role.MEMBER)).isFalse();
    }

    @Test
    void ownersAndAdminsManageStatuses() {
        assertThat(StatusPolicy.canManage(Role.OWNER)).isTrue();
        assertThat(StatusPolicy.canManage(Role.ADMIN)).isTrue();
        assertThat(StatusPolicy.canManage(Role.MEMBER)).isFalse();
    }

    @Test
    void creatorsAdminsAndOwnersDeleteIssues() {
        for (Role role : Role.values()) {
            assertThat(IssuePolicy.canDelete(role, true)).isTrue();
        }
        assertThat(IssuePolicy.canDelete(Role.OWNER, false)).isTrue();
        assertThat(IssuePolicy.canDelete(Role.ADMIN, false)).isTrue();
        assertThat(IssuePolicy.canDelete(Role.MEMBER, false)).isFalse();
    }
}
