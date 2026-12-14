package com.orchestragent.support;

import com.orchestragent.support.CliClient.Response;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

/** Base of the integration tests: the real server on a random port, Postgres, Redis and the fake Google. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
public abstract class IntegrationTest {

    @LocalServerPort
    protected int port;

    @Autowired
    protected JdbcClient jdbc;

    @Autowired
    protected StringRedisTemplate redis;

    @Autowired
    protected MutableClock clock;

    @BeforeEach
    void resetClock() {
        clock.reset();
    }

    @AfterEach
    void resetClockAfter() {
        clock.reset();
    }

    protected BrowserClient browser() {
        return new BrowserClient(port);
    }

    protected CliClient cli() {
        return new CliClient(port);
    }

    /** A new person signed in with Google in a new browser. */
    protected BrowserClient signedIn(String emailLocalPart) {
        BrowserClient b = browser();
        String subject = "sub-" + UUID.randomUUID();
        b.signInWithGoogle(subject, emailLocalPart + "-" + subject.substring(4, 12) + "@example.com");
        return b;
    }

    /** Runs orchestragent login for the person signed in in this browser; returns the token pair response. */
    protected Response connectMachine(BrowserClient person, UUID machineId, String previousRefreshToken) {
        CliClient cli = cli();
        Response started = cli.post("/api/auth/device", CliClient.json("machineId", machineId.toString(),
                "hostname", "test-host", "os", "linux", "cliVersion", "0.1.0"));
        if (started.status() != 200) {
            throw new IllegalStateException("start failed: " + started.raw().body());
        }
        var approved = person.post("/api/auth/device/" + started.text("userCode") + "/approve");
        if (approved.statusCode() != 204) {
            throw new IllegalStateException("approve failed: " + approved.statusCode() + " " + approved.body());
        }
        return cli.post("/api/auth/device/token", CliClient.json("deviceCode", started.text("deviceCode"),
                "previousRefreshToken", previousRefreshToken));
    }
}
