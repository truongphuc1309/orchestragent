package com.orchestragent.domain.workspace.enums;

import java.util.Locale;

/** What the invitation page shows to the person who opened the link. */
public enum InvitationOutlook {
    /** Pending, not expired, for this account's email: it can be joined. */
    VALID,
    EXPIRED,
    REVOKED,
    /** The person is a member now (joined with this or another invitation): the page opens the workspace. */
    JOINED,
    /** Already used, and the person is not a member (they left, or someone else used it). */
    USED,
    /** Pending, but the account's email is not the invited address. */
    OTHER_ACCOUNT;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }
}
