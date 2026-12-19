package com.orchestragent.domain.identity.enums;

/** What one poll of the CLI gets while it waits for the person to decide. */
public enum PollOutcome { PENDING, SLOW_DOWN, APPROVED, DENIED, EXPIRED }
