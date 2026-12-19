package com.orchestragent.domain.shared.interfaces.gateway;

import java.time.Duration;

/**
 * Fixed-window counters. {@link #hit} counts one event and throws {@code rate_limited} once the limit is passed;
 * {@link #isExhausted} only reads. Implementations fail closed (auth.unavailable) when they cannot count.
 */
public interface IRateLimiter {

    void hit(String rule, String key, int limit, Duration window);

    boolean isExhausted(String rule, String key, int limit);
}
