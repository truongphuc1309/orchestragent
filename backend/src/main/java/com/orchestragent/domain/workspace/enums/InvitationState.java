package com.orchestragent.domain.workspace.enums;

import java.util.Locale;

/** What is stored. "Expired" is not a state: a pending invitation past its expiry date. */
public enum InvitationState {
    PENDING, ACCEPTED, REVOKED;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static InvitationState of(String code) {
        return valueOf(code.toUpperCase(Locale.ROOT));
    }
}
