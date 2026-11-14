package com.orchestragent.agent.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** The effort and permission mode of an agent, and the codes they travel as. */
class AgentOptionsTest {

    private static final Instant T0 = Instant.parse("2026-01-01T10:00:00Z");

    private Agent newAgent() {
        return Agent.create(UUID.randomUUID(), "Builder", "", new RuntimeId(UUID.randomUUID()), null, UUID.randomUUID(), T0);
    }

    @Test
    void anAgentStartsWithTheDefaultEffortAndPermissionModeAndNoPicture() {
        Agent agent = newAgent();

        assertThat(agent.effort()).isNull();
        assertThat(agent.permissionMode()).isNull();
        assertThat(agent.avatar()).isNull();
    }

    @Test
    void anAgentCanBeCreatedWithEffortAndPermissionMode() {
        Agent agent = Agent.create(
                UUID.randomUUID(), "Builder", "", new RuntimeId(UUID.randomUUID()), "opus", Effort.HIGH, PermissionMode.PLAN,
                UUID.randomUUID(), T0);

        assertThat(agent.effort()).isEqualTo(Effort.HIGH);
        assertThat(agent.permissionMode()).isEqualTo(PermissionMode.PLAN);
    }

    @Test
    void changesReportRealChangesOnly() {
        Agent agent = newAgent();

        assertThat(agent.changeEffort(null)).isFalse();
        assertThat(agent.changeEffort(Effort.MAX)).isTrue();
        assertThat(agent.changeEffort(Effort.MAX)).isFalse();
        assertThat(agent.changePermissionMode(PermissionMode.AUTO)).isTrue();
        assertThat(agent.changePermissionMode(PermissionMode.AUTO)).isFalse();
        assertThat(agent.changePermissionMode(null)).isTrue();
        assertThat(agent.permissionMode()).isNull();
    }

    @Test
    void anArchivedAgentCannotChangeEffortOrPermissionMode() {
        Agent agent = newAgent();
        agent.archive(T0);

        assertThatThrownBy(() -> agent.changeEffort(Effort.LOW)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> agent.changePermissionMode(PermissionMode.PLAN)).isInstanceOf(ConflictException.class);
    }

    @Test
    void effortCodesAreTheOnesTheCliTakes() {
        assertThat(Effort.values()).extracting(Effort::code).containsExactly("low", "medium", "high", "xhigh", "max");
        for (Effort effort : Effort.values()) {
            assertThat(Effort.fromCode(effort.code())).isEqualTo(effort);
        }
        assertThat(Effort.fromCode(" High ")).isEqualTo(Effort.HIGH);
    }

    @Test
    void blankEffortMeansTheDefaultAndUnknownEffortIsRefused() {
        assertThat(Effort.fromCode(null)).isNull();
        assertThat(Effort.fromCode("  ")).isNull();
        assertThatThrownBy(() -> Effort.fromCode("extreme"))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("agent.invalid_effort");
    }

    @Test
    void permissionModeCodesAreTheOnesTheCliTakes() {
        assertThat(PermissionMode.values()).extracting(PermissionMode::code)
                .containsExactly("plan", "acceptEdits", "auto", "dontAsk", "bypassPermissions");
        for (PermissionMode mode : PermissionMode.values()) {
            assertThat(PermissionMode.fromCode(mode.code())).isEqualTo(mode);
        }
    }

    @Test
    void blankPermissionModeMeansTheDefaultAndUnknownOrManualIsRefused() {
        assertThat(PermissionMode.fromCode(null)).isNull();
        assertThat(PermissionMode.fromCode("")).isNull();
        for (String bad : new String[] {"yolo", "manual", "acceptedits", "ACCEPT_EDITS"}) {
            assertThatThrownBy(() -> PermissionMode.fromCode(bad))
                    .as(bad)
                    .isInstanceOf(ValidationException.class)
                    .extracting("code")
                    .isEqualTo("agent.invalid_permission_mode");
        }
    }
}
