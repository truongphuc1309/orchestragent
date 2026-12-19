package com.orchestragent.domain.identity.enums;

import java.util.Locale;

/** The values of {@code /sign-in?error=}. */
public enum SignInRefusalReason {
    CANCELLED, UNVERIFIED_EMAIL, DOMAIN_NOT_ALLOWED, FAILED;

    public String wire() {
        return name().toLowerCase(Locale.ROOT);
    }
}
