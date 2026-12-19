package com.orchestragent.domain.workspace.valueobject;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Published with an invitation that was created or sent again, in the same transaction (event outbox). The email goes
 * out after the commit; {@code sentAt} tells an old event from the latest sending.
 */
public record InvitationSent(UUID invitationId, Instant sentAt) {

    public InvitationSent {
        Objects.requireNonNull(invitationId);
        Objects.requireNonNull(sentAt);
    }
}
