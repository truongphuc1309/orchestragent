package com.orchestragent.domain.workspace.enums;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class RoleTest {

    @Test
    void rolesAreReadFromTheirCodes() {
        assertThat(Role.of("owner")).isEqualTo(Role.OWNER);
        assertThat(Role.of("admin")).isEqualTo(Role.ADMIN);
        assertThat(Role.of("member")).isEqualTo(Role.MEMBER);
        assertThat(Role.ADMIN.code()).isEqualTo("admin");
    }

    @Test
    void anUnknownRoleIsRefused() {
        assertThatThrownBy(() -> Role.of("Owner")).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo("member.invalid_role"));
        assertThatThrownBy(() -> Role.of(null)).isInstanceOf(DomainException.class);
    }
}
