package com.orchestragent.domain.shared.util;

import com.fasterxml.uuid.Generators;
import com.fasterxml.uuid.impl.TimeBasedEpochGenerator;
import java.util.UUID;

/** UUIDv7 identifiers, generated in the application. */
public final class IdUtil {

    private static final TimeBasedEpochGenerator V7 = Generators.timeBasedEpochGenerator();

    private IdUtil() {
    }

    public static UUID newV7() {
        return V7.generate();
    }
}
