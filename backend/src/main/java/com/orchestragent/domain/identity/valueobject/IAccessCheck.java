package com.orchestragent.domain.identity.valueobject;

/** The outcome of checking an access token on a request. */
public sealed interface IAccessCheck {

    record Granted(TokenClaims claims) implements IAccessCheck {
    }

    /** Expired but otherwise ours: the client should refresh (auth.token_expired). */
    record Expired() implements IAccessCheck {
    }

    /** Anything else: bad signature, wrong audience or type, revoked (auth.unauthenticated). */
    record Refused() implements IAccessCheck {
    }
}
