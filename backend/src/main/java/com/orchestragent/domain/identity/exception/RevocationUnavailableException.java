package com.orchestragent.domain.identity.exception;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.time.Duration;

/** The revocation list cannot answer: sign-ins cannot be checked, so the request is refused (fail closed). */
public class RevocationUnavailableException extends DomainException {

    public RevocationUnavailableException(Throwable cause) {
        super(ErrorKind.UNAVAILABLE, "auth.unavailable", "Sign-in cannot be checked right now; try again shortly.",
                Duration.ofSeconds(5));
        initCause(cause);
    }
}
