package com.orchestragent.domain.workspace.policy;

import java.time.Duration;

/** How long an invitation works and how many emails a workspace may send (PRD section 6). */
public final class InvitationLimits {

    /** From the last time the invitation was sent. */
    public static final Duration VALIDITY = Duration.ofDays(7);

    /** Invitation emails (new or resent) per workspace in one window. */
    public static final int EMAILS_PER_WINDOW = 50;

    public static final Duration WINDOW = Duration.ofHours(24);

    /** Addresses in one invite request (the onboarding step sends several). */
    public static final int MAX_PER_REQUEST = 20;

    /** Rule name for the rate limiter. */
    public static final String RATE_RULE = "invitation.sent";

    private InvitationLimits() {
    }
}
