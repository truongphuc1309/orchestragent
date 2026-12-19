package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.workspace.enums.Role;
import java.time.Instant;
import java.util.Objects;

/** What the invitation email says. Every value is plain text; the mailer escapes what it puts into HTML. */
public record InvitationEmail(InvitedEmail to, String workspaceName, String inviterName, Role role, String link,
                              Instant expiresAt) {

    public InvitationEmail {
        Objects.requireNonNull(to);
        Objects.requireNonNull(workspaceName);
        Objects.requireNonNull(inviterName);
        Objects.requireNonNull(role);
        Objects.requireNonNull(link);
        Objects.requireNonNull(expiresAt);
    }
}
