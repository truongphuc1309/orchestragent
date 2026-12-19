package com.orchestragent.presentation.daemon;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.CliClient.Response;
import com.orchestragent.support.IntegrationTest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DeviceLoginIT extends IntegrationTest {

    private Response start(UUID machineId) {
        return cli().post("/api/auth/device", CliClient.json("machineId", machineId.toString(), "hostname", "ada-laptop",
                "os", "linux", "cliVersion", "0.1.0"));
    }

    private Response poll(String deviceCode, String previous) {
        return cli().post("/api/auth/device/token", CliClient.json("deviceCode", deviceCode,
                "previousRefreshToken", previous));
    }

    private int machineRows(String refreshFamilyOwnerEmailPart) {
        return jdbc.sql("""
                select count(*) from identity.machines m join identity.users u on u.id = m.user_id
                where u.email like ?""").param(refreshFamilyOwnerEmailPart + "%").query(Integer.class).single();
    }

    @Test
    void startingARequestGivesALinkWithTheCode() {
        Response started = start(UUID.randomUUID());
        assertThat(started.status()).isEqualTo(200);
        String userCode = started.text("userCode");
        assertThat(userCode).matches("[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}");
        assertThat(started.text("verificationUri")).isEqualTo("http://localhost:5173/device");
        assertThat(started.text("verificationUriComplete")).isEqualTo("http://localhost:5173/device?code=" + userCode);
        assertThat(started.body().get("expiresIn").asInt()).isEqualTo(600);
        assertThat(started.text("deviceCode")).hasSizeGreaterThan(40);
    }

    @Test
    void anInvalidStartIsABadRequest() {
        Response bad = cli().post("/api/auth/device", "{\"machineId\":\"nope\"}");
        assertThat(bad.status()).isEqualTo(400);
        assertThat(bad.code()).isEqualTo("validation.invalid");
    }

    @Test
    void theApprovalPageNeedsASessionAndOpeningItApprovesNothing() {
        Response started = start(UUID.randomUUID());
        String userCode = started.text("userCode");
        assertThat(browser().get("/api/auth/device/" + userCode).statusCode()).isEqualTo(401);

        BrowserClient ada = signedIn("ada");
        HttpResponse<String> details = ada.get("/api/auth/device/" + userCode.toLowerCase().replace("-", ""));
        assertThat(details.statusCode()).isEqualTo(200);
        assertThat(details.body()).contains("\"hostname\":\"ada-laptop\"").contains("\"state\":\"pending\"")
                .contains("\"ipAddress\"").contains("\"userCode\":\"" + userCode + "\"");
        assertThat(poll(started.text("deviceCode"), null).code()).isEqualTo("device.authorization_pending");
        assertThat(ada.postWithoutCsrf("/api/auth/device/" + userCode + "/approve").statusCode()).isEqualTo(403);
        assertThat(poll(started.text("deviceCode"), null).code()).isIn("device.authorization_pending", "device.slow_down");
    }

    @Test
    void approvalConnectsTheMachineAndTheTokensAreHandedOverOnce() {
        BrowserClient ada = signedIn("ada");
        Response started = start(UUID.randomUUID());
        assertThat(ada.post("/api/auth/device/" + started.text("userCode") + "/approve").statusCode()).isEqualTo(204);
        assertThat(ada.post("/api/auth/device/" + started.text("userCode") + "/approve").statusCode()).isEqualTo(409);

        Response tokens = poll(started.text("deviceCode"), null);
        assertThat(tokens.status()).isEqualTo(200);
        assertThat(tokens.text("email")).startsWith("ada-");
        assertThat(tokens.text("accessToken")).isNotBlank();
        assertThat(tokens.text("refreshToken")).isNotBlank();
        assertThat(tokens.text("accessExpiresAt")).isNotBlank();
        assertThat(poll(started.text("deviceCode"), null).code()).isEqualTo("device.expired");

        Response me = cli().get("/api/daemon/me", tokens.text("accessToken"));
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.text("email")).isEqualTo(tokens.text("email"));
        assertThat(me.body().get("machine").get("hostname").asString()).isEqualTo("ada-laptop");
    }

    @Test
    void aDoubleApproveIsRefusedAndADeniedRequestTellsTheCli() {
        BrowserClient ada = signedIn("ada");
        Response started = start(UUID.randomUUID());
        String code = started.text("userCode");
        assertThat(ada.post("/api/auth/device/" + code + "/deny").statusCode()).isEqualTo(204);
        HttpResponse<String> again = ada.post("/api/auth/device/" + code + "/approve");
        assertThat(again.statusCode()).isEqualTo(409);
        assertThat(again.body()).contains("device.not_pending");
        assertThat(poll(started.text("deviceCode"), null).code()).isEqualTo("device.access_denied");
        assertThat(poll(started.text("deviceCode"), null).code()).isEqualTo("device.expired");
    }

    @Test
    void pollingTooFastIsToldToSlowDown() {
        Response started = start(UUID.randomUUID());
        assertThat(poll(started.text("deviceCode"), null).code()).isEqualTo("device.authorization_pending");
        Response fast = poll(started.text("deviceCode"), null);
        assertThat(fast.status()).isEqualTo(400);
        assertThat(fast.code()).isEqualTo("device.slow_down");
    }

    @Test
    void anUnknownOrExpiredRequestIsExpired() {
        assertThat(poll("no-such-device-code", null).code()).isEqualTo("device.expired");
        Response started = start(UUID.randomUUID());
        clock.advance(Duration.ofMinutes(10));
        BrowserClient ada = signedIn("ada");
        assertThat(ada.post("/api/auth/device/" + started.text("userCode") + "/approve").statusCode()).isEqualTo(404);
        assertThat(poll(started.text("deviceCode"), null).code()).isEqualTo("device.expired");
    }

    @Test
    void loggingInAgainOnTheSameMachineReplacesTheOldTokens() {
        BrowserClient ada = signedIn("ada");
        UUID machine = UUID.randomUUID();
        Response first = connectMachine(ada, machine, null);
        Response second = connectMachine(ada, machine, null);
        assertThat(cli().get("/api/daemon/me", first.text("accessToken")).status()).isEqualTo(401);
        assertThat(refresh(first.text("refreshToken")).status()).isEqualTo(401);
        assertThat(cli().get("/api/daemon/me", second.text("accessToken")).status()).isEqualTo(200);
        assertThat(jdbc.sql("select count(*) from identity.machines where machine_id = ?").param(machine)
                .query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void thePreviousTokenIsRevokedWhenTheCliLogsInWithANewMachineId() {
        BrowserClient ada = signedIn("ada");
        Response first = connectMachine(ada, UUID.randomUUID(), null);
        Response second = connectMachine(ada, UUID.randomUUID(), first.text("refreshToken"));
        assertThat(cli().get("/api/daemon/me", first.text("accessToken")).status()).isEqualTo(401);
        assertThat(cli().get("/api/daemon/me", second.text("accessToken")).status()).isEqualTo(200);
        assertThat(ada.get("/api/me/machines").body()).doesNotContain(first.body().get("accessToken").asString());
        assertThat(countMachines(ada)).isEqualTo(1);
    }

    @Test
    void anotherAccountsPreviousTokenIsIgnored() {
        BrowserClient bob = signedIn("bob");
        Response bobs = connectMachine(bob, UUID.randomUUID(), null);
        BrowserClient ada = signedIn("ada");
        connectMachine(ada, UUID.randomUUID(), bobs.text("refreshToken"));
        assertThat(cli().get("/api/daemon/me", bobs.text("accessToken")).status()).isEqualTo(200);
    }

    @Test
    void aMachineRefreshesWhileItsRowExistsAndNotAfter() {
        BrowserClient ada = signedIn("ada");
        Response login = connectMachine(ada, UUID.randomUUID(), null);
        clock.advance(Duration.ofMinutes(20));
        assertThat(cli().get("/api/daemon/me", login.text("accessToken")).code()).isEqualTo("auth.token_expired");
        Response renewed = refresh(login.text("refreshToken"));
        assertThat(renewed.status()).isEqualTo(200);
        assertThat(cli().get("/api/daemon/me", renewed.text("accessToken")).status()).isEqualTo(200);

        jdbc.sql("delete from identity.machines where fid in (select fid from identity.machines m join identity.users u"
                + " on u.id = m.user_id where u.email = ?)").param(renewed.text("email")).update();
        assertThat(refresh(renewed.text("refreshToken")).status()).isEqualTo(401);
    }

    @Test
    void logoutStopsBothTokensAtOnceAndForgetsTheMachine() {
        BrowserClient ada = signedIn("ada");
        Response login = connectMachine(ada, UUID.randomUUID(), null);
        Response out = cli().post("/api/auth/token/revoke", CliClient.json("refreshToken", login.text("refreshToken")));
        assertThat(out.status()).isEqualTo(204);
        assertThat(cli().get("/api/daemon/me", login.text("accessToken")).status()).isEqualTo(401);
        assertThat(refresh(login.text("refreshToken")).status()).isEqualTo(401);
        assertThat(countMachines(ada)).isZero();
        assertThat(cli().post("/api/auth/token/revoke", CliClient.json("refreshToken", "garbage")).status())
                .isEqualTo(204);
    }

    @Test
    void disconnectingFromTheMachinesPageStopsBothTokensAtOnce() {
        BrowserClient ada = signedIn("ada");
        Response login = connectMachine(ada, UUID.randomUUID(), null);
        HttpResponse<String> list = ada.get("/api/me/machines");
        assertThat(list.statusCode()).isEqualTo(200);
        String id = list.body().replaceAll("(?s).*\"id\":\"([0-9a-f-]+)\".*", "$1");
        assertThat(ada.delete("/api/me/machines/" + id).statusCode()).isEqualTo(204);
        assertThat(cli().get("/api/daemon/me", login.text("accessToken")).status()).isEqualTo(401);
        assertThat(refresh(login.text("refreshToken")).status()).isEqualTo(401);
        assertThat(countMachines(ada)).isZero();
    }

    @Test
    void nobodyCanDisconnectAnotherAccountsMachine() {
        BrowserClient bob = signedIn("bob");
        Response bobs = connectMachine(bob, UUID.randomUUID(), null);
        String id = bob.get("/api/me/machines").body().replaceAll("(?s).*\"id\":\"([0-9a-f-]+)\".*", "$1");
        BrowserClient ada = signedIn("ada");
        HttpResponse<String> attempt = ada.delete("/api/me/machines/" + id);
        assertThat(attempt.statusCode()).isEqualTo(404);
        assertThat(attempt.body()).contains("machine.not_found");
        assertThat(ada.get("/api/me/machines").body()).isEqualTo("[]");
        assertThat(cli().get("/api/daemon/me", bobs.text("accessToken")).status()).isEqualTo(200);
    }

    private Response refresh(String refreshToken) {
        return cli().post("/api/auth/token/refresh", CliClient.json("refreshToken", refreshToken));
    }

    private static int countMachines(BrowserClient person) {
        String body = person.get("/api/me/machines").body();
        return body.equals("[]") ? 0 : body.split("\"machineId\"").length - 1;
    }
}
