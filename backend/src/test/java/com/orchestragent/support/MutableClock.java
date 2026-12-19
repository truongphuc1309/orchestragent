package com.orchestragent.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** A clock tests can move. Follows real time until a test sets or advances it. */
public final class MutableClock extends Clock {

    private Duration offset = Duration.ZERO;
    private Instant fixed;

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }

    @Override
    public synchronized Instant instant() {
        return fixed != null ? fixed : Instant.now().plus(offset);
    }

    public synchronized void advance(Duration by) {
        if (fixed != null) {
            fixed = fixed.plus(by);
        } else {
            offset = offset.plus(by);
        }
    }

    public synchronized void setFixed(Instant at) {
        fixed = at;
    }

    public synchronized void reset() {
        offset = Duration.ZERO;
        fixed = null;
    }
}
