package com.orchestragent.domain.identity.policy;

import java.time.Duration;

/**
 * How often a person or an address may try to sign in, and how often the CLI may poll (design D9). The values come from
 * the configuration; the test profile raises them, one test context lowers them.
 */
public record SignInLimits(int startsPerIpPerHour, int wrongCodesPerAccountPerHour, int refreshesPerIpPerHour,
                           Duration pollInterval) {

    public static final Duration WINDOW = Duration.ofHours(1);
}
