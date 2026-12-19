package com.orchestragent.domain.shared.enums;

/** What sort of refusal a DomainException is; the web layer maps it to an HTTP status. */
public enum ErrorKind { INVALID, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT, RATE_LIMITED, UNAVAILABLE }
