package com.orchestragent.presentation;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.CliClient.Response;
import com.orchestragent.support.IntegrationTest;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** No token or code reaches the logs, Postgres or Redis: only token IDs, family IDs and hashes do. */
@ExtendWith(OutputCaptureExtension.class)
class LogHygieneIT extends IntegrationTest {

    @Test
    void secretsStayOutOfLogsAndStores(CapturedOutput output) {
        List<String> secrets = new ArrayList<>();
        BrowserClient ada = signedIn("ada");
        secrets.add(ada.cookies().get("oa_access"));
        secrets.add(ada.cookies().get("oa_refresh"));
        clock.advance(Duration.ofMinutes(16));
        ada.get("/api/me");
        ada.post("/api/auth/refresh");
        secrets.add(ada.cookies().get("oa_access"));
        secrets.add(ada.cookies().get("oa_refresh"));

        CliClient cli = cli();
        Response started = cli.post("/api/auth/device", CliClient.json("machineId", UUID.randomUUID().toString(),
                "hostname", "h", "os", "linux", "cliVersion", "0.1.0"));
        secrets.add(started.text("deviceCode"));
        ada.post("/api/auth/device/" + started.text("userCode") + "/approve");
        Response login = cli.post("/api/auth/device/token", CliClient.json("deviceCode", started.text("deviceCode")));
        secrets.add(login.text("accessToken"));
        secrets.add(login.text("refreshToken"));
        Response renewed = cli.post("/api/auth/token/refresh", CliClient.json("refreshToken", login.text("refreshToken")));
        secrets.add(renewed.text("accessToken"));
        secrets.add(renewed.text("refreshToken"));
        cli.get("/api/daemon/me", renewed.text("accessToken"));
        cli.post("/api/auth/token/revoke", CliClient.json("refreshToken", renewed.text("refreshToken")));
        ada.post("/api/auth/logout");
        ada.get("/api/me");

        assertThat(secrets).doesNotContainNull().allMatch(s -> s.length() > 20);
        String logs = output.getAll();
        StringBuilder stores = new StringBuilder();
        for (String key : redis.keys("*")) {
            stores.append(key).append(' ');
            String type = redis.type(key).code();
            if (type.equals("string")) {
                stores.append(redis.opsForValue().get(key)).append(' ');
            } else if (type.equals("hash")) {
                stores.append(redis.opsForHash().entries(key)).append(' ');
            }
        }
        stores.append(jdbc.sql("select string_agg(u::text, ' ') from identity.users u").query(String.class).single());
        stores.append(jdbc.sql("select coalesce(string_agg(m::text, ' '), '') from identity.machines m")
                .query(String.class).single());
        for (String secret : secrets) {
            assertThat(logs).doesNotContain(secret);
            assertThat(stores.toString()).doesNotContain(secret);
            String signature = secret.substring(secret.lastIndexOf('.') + 1);
            assertThat(logs).doesNotContain(signature);
        }
        assertThat(logs).doesNotContain(started.text("userCode"));
        assertThat(stores.toString()).doesNotContain(started.text("userCode").replace("-", ""));
    }
}
