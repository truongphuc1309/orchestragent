package com.orchestragent.presentation.daemon;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.CliClient.Response;
import com.orchestragent.support.IntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = {
        "orchestragent.auth.device-starts-per-ip-per-hour=3",
        "orchestragent.auth.wrong-codes-per-account-per-hour=2",
        "orchestragent.auth.refreshes-per-ip-per-hour=3"})
class RateLimitIT extends IntegrationTest {

    @BeforeEach
    void clearCounters() {
        var keys = redis.keys("ratelimit:*");
        if (keys != null && !keys.isEmpty()) {
            redis.delete(keys);
        }
    }

    private Response start() {
        return cli().post("/api/auth/device", CliClient.json("machineId", UUID.randomUUID().toString(),
                "hostname", "h", "os", "linux", "cliVersion", "0.1.0"));
    }

    @Test
    void connectionRequestsAreLimitedPerAddress() {
        for (int i = 0; i < 3; i++) {
            assertThat(start().status()).isEqualTo(200);
        }
        Response limited = start();
        assertThat(limited.status()).isEqualTo(429);
        assertThat(limited.code()).isEqualTo("rate_limited");
        assertThat(limited.raw().headers().firstValue("Retry-After")).isPresent();
    }

    @Test
    void wrongCodesAreLimitedPerAccountAndThenEvenTheRightCodeIsRefused() {
        Response started = start();
        BrowserClient ada = signedIn("ada");
        assertThat(ada.get("/api/auth/device/BBBB-BBBB").statusCode()).isEqualTo(404);
        assertThat(ada.get("/api/auth/device/not-a-code").statusCode()).isEqualTo(404);
        assertThat(ada.get("/api/auth/device/" + started.text("userCode")).statusCode()).isEqualTo(429);
        assertThat(ada.post("/api/auth/device/" + started.text("userCode") + "/approve").statusCode()).isEqualTo(429);
        BrowserClient bob = signedIn("bob");
        assertThat(bob.get("/api/auth/device/" + started.text("userCode")).statusCode()).isEqualTo(200);
    }

    @Test
    void refreshesAreLimitedPerAddress() {
        for (int i = 0; i < 3; i++) {
            assertThat(cli().post("/api/auth/token/refresh", CliClient.json("refreshToken", "x")).status())
                    .isEqualTo(401);
        }
        assertThat(cli().post("/api/auth/token/refresh", CliClient.json("refreshToken", "x")).status()).isEqualTo(429);
        BrowserClient ada = browser();
        ada.ensureCsrf();
        assertThat(ada.post("/api/auth/refresh").statusCode()).isEqualTo(429);
    }
}
