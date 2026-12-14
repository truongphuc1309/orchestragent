package com.orchestragent.presentation.web.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.TestcontainersConfiguration;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Redis unreachable (its container paused): every check fails closed with 503, nobody is signed out. */
class RedisDownIT extends IntegrationTest {

    private static void pause() {
        var redis = TestcontainersConfiguration.REDIS;
        redis.getDockerClient().pauseContainerCmd(redis.getContainerId()).exec();
    }

    private void resume() {
        var redis = TestcontainersConfiguration.REDIS;
        redis.getDockerClient().unpauseContainerCmd(redis.getContainerId()).exec();
        org.awaitility.Awaitility.await().atMost(Duration.ofSeconds(30)).ignoreExceptions()
                .until(() -> "PONG".equals(this.redis.getConnectionFactory().getConnection().ping()));
    }

    @Test
    void theApiRefusesWith503AndNobodyIsSignedOut() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        var machine = connectMachine(b, UUID.randomUUID(), null);
        String refreshBefore = b.cookies().get("oa_refresh");
        pause();
        try {
            HttpResponse<String> me = b.get("/api/me");
            assertThat(me.statusCode()).isEqualTo(503);
            assertThat(me.body()).contains("auth.unavailable");
            assertThat(me.headers().firstValue("Retry-After")).isPresent();

            HttpResponse<String> refresh = b.post("/api/auth/refresh");
            assertThat(refresh.statusCode()).isEqualTo(503);
            assertThat(refresh.headers().allValues("Set-Cookie")).noneMatch(h -> h.startsWith("oa_"));
            assertThat(b.cookies().get("oa_refresh")).isEqualTo(refreshBefore);

            assertThat(cli().get("/api/daemon/me", machine.text("accessToken")).status()).isEqualTo(503);
            assertThat(cli().post("/api/auth/token/refresh", CliClient.json("refreshToken",
                    machine.text("refreshToken"))).status()).isEqualTo(503);
        } finally {
            resume();
        }
        clock.advance(Duration.ofSeconds(30));
        assertThat(b.get("/api/me").statusCode()).isEqualTo(200);
        assertThat(b.post("/api/auth/refresh").statusCode()).isEqualTo(204);
        assertThat(cli().post("/api/auth/token/refresh", CliClient.json("refreshToken",
                machine.text("refreshToken"))).status()).isEqualTo(200);
    }

    @Test
    void aSignOutThatCannotBeRecordedSaysSoAndKeepsTheCookies() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        pause();
        try {
            HttpResponse<String> out = b.post("/api/auth/logout");
            assertThat(out.statusCode()).isEqualTo(503);
            assertThat(out.headers().allValues("Set-Cookie")).noneMatch(h -> h.startsWith("oa_"));
        } finally {
            resume();
        }
        assertThat(b.post("/api/auth/logout").statusCode()).isEqualTo(204);
        assertThat(b.get("/api/me").statusCode()).isEqualTo(401);
    }
}
