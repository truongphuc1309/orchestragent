package com.orchestragent.domain.identity.policy;

import com.orchestragent.domain.identity.enums.TokenType;
import java.time.Duration;

/** Lifetimes of the sign-in tokens (OpenSpec change google-sign-in, design D2 and D5). */
public final class TokenLifetimes {

    public static final Duration ACCESS = Duration.ofMinutes(15);
    /** From issue; every refresh issues a new one, so a sign-in lives while it is used. */
    public static final Duration REFRESH = Duration.ofDays(7);
    public static final Duration CLOCK_LEEWAY = Duration.ofSeconds(30);
    /** Two requests rotating the same refresh token within this time are a race, not a replay. */
    public static final Duration ROTATION_ALLOWANCE = Duration.ofSeconds(10);
    /** A revoked family is remembered as long as any of its tokens can still be valid. */
    public static final Duration FAMILY_MEMORY = REFRESH;

    private TokenLifetimes() {
    }

    public static Duration of(TokenType type) {
        return type == TokenType.ACCESS ? ACCESS : REFRESH;
    }
}
