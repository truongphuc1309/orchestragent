package com.orchestragent.domain.identity.exception;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** The sign-in refusals clients act on. Every 401 but an expired access token uses one code on purpose. */
public final class AuthFailures {

    private AuthFailures() {
    }

    public static DomainException unauthenticated() {
        return new DomainException(ErrorKind.UNAUTHENTICATED, "auth.unauthenticated", "Sign in again.");
    }

    public static DomainException tokenExpired() {
        return new DomainException(ErrorKind.UNAUTHENTICATED, "auth.token_expired", "The access token has expired.");
    }

    public static DomainException refreshSuperseded() {
        return new DomainException(ErrorKind.CONFLICT, "auth.refresh_superseded",
                "Another request already renewed this sign-in.");
    }
}
