package com.orchestragent.presentation.web.workspace.response;

import com.orchestragent.domain.workspace.entity.Invitation;
import java.time.Instant;
import java.util.UUID;

/** A pending invitation in the members page; {@code expired} until it is resent or revoked. */
public record InvitationResponse(UUID id, String email, String role, Instant sentAt, Instant expiresAt,
                                 boolean expired) {

    public static InvitationResponse of(Invitation i, Instant now) {
        return new InvitationResponse(i.id(), i.email().value(), i.role().code(), i.sentAt(), i.expiresAt(),
                i.isExpired(now));
    }
}
