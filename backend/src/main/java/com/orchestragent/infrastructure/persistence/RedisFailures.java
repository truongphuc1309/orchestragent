package com.orchestragent.infrastructure.persistence;

import com.orchestragent.domain.identity.exception.RevocationUnavailableException;
import java.util.function.Supplier;
import org.springframework.dao.DataAccessException;

/** Every Redis failure becomes auth.unavailable: sign-ins that cannot be checked are refused, never let through. */
public final class RedisFailures {

    private RedisFailures() {
    }

    public static <T> T guard(Supplier<T> call) {
        try {
            return call.get();
        } catch (DataAccessException | IllegalStateException e) {
            throw new RevocationUnavailableException(e);
        }
    }

    public static void run(Runnable call) {
        guard(() -> {
            call.run();
            return null;
        });
    }
}
