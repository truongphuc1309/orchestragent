package com.orchestragent.domain.workspace.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.enums.InvitationState;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class InvitationTest {

    private static final Instant SENT = Instant.parse("2026-12-01T10:00:00Z");

    private static Invitation invitation() {
        return Invitation.create(UUID.randomUUID(), new WorkspaceId(UUID.randomUUID()), new InvitedEmail("sam@acme.dev"),
                Role.MEMBER, new UserId(UUID.randomUUID()), SENT);
    }

    @Test
    void anInvitationWorksForSevenDaysAndNotAtTheirEnd() {
        Invitation i = invitation();
        assertThat(i.expiresAt()).isEqualTo(SENT.plus(Duration.ofDays(7)));
        assertThat(i.isUsable(SENT.plus(Duration.ofDays(7)).minusMillis(1))).isTrue();
        assertThat(i.isExpired(SENT.plus(Duration.ofDays(7)).minusMillis(1))).isFalse();
        assertThat(i.isUsable(SENT.plus(Duration.ofDays(7)))).isFalse();
        assertThat(i.isExpired(SENT.plus(Duration.ofDays(7)))).isTrue();
    }

    @Test
    void resendingStartsTheSevenDaysAgain() {
        Instant later = SENT.plus(Duration.ofDays(8));
        Invitation again = invitation().resent(later);
        assertThat(again.sentAt()).isEqualTo(later);
        assertThat(again.isUsable(later.plus(Duration.ofDays(6)))).isTrue();
    }

    @Test
    void onlyAPendingInvitationIsUsableOrExpired() {
        Invitation i = invitation();
        Invitation revoked = new Invitation(i.id(), i.workspaceId(), i.email(), i.role(), i.invitedBy(), i.sentAt(),
                i.expiresAt(), InvitationState.REVOKED, Optional.empty());
        assertThat(revoked.isUsable(SENT)).isFalse();
        assertThat(revoked.isExpired(SENT.plus(Duration.ofDays(30)))).isFalse();
    }

    @Test
    void nobodyIsInvitedAsAnOwner() {
        assertThatThrownBy(() -> Invitation.create(UUID.randomUUID(), new WorkspaceId(UUID.randomUUID()),
                new InvitedEmail("sam@acme.dev"), Role.OWNER, new UserId(UUID.randomUUID()), SENT))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
