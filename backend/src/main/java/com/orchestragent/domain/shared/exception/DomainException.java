package com.orchestragent.domain.shared.exception;

import com.orchestragent.domain.shared.enums.ErrorKind;
import java.time.Duration;
import java.util.Objects;
import java.util.Optional;

/**
 * A business rule said no. {@code code} is stable and reaches clients ({@code auth.token_expired}); the kind says
 * what sort of refusal it is, and the web layer maps it to an HTTP status.
 */
public class DomainException extends RuntimeException {

    private final String code;
    private final ErrorKind kind;
    private final Duration retryAfter;

    public DomainException(ErrorKind kind, String code, String message) {
        this(kind, code, message, null);
    }

    public DomainException(ErrorKind kind, String code, String message, Duration retryAfter) {
        super(message);
        this.kind = Objects.requireNonNull(kind);
        this.code = Objects.requireNonNull(code);
        this.retryAfter = retryAfter;
    }

    public String code() {
        return code;
    }

    public ErrorKind kind() {
        return kind;
    }

    public Optional<Duration> retryAfter() {
        return Optional.ofNullable(retryAfter);
    }
}
