package com.orchestragent.presentation.web.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.IntegrationTest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

class SessionIT extends IntegrationTest {

    @Test
    void withoutASessionTheApiAnswersUnauthenticated() {
        HttpResponse<String> me = browser().get("/api/me");
        assertThat(me.statusCode()).isEqualTo(401);
        assertThat(me.body()).contains("\"code\":\"auth.unauthenticated\"");
        assertThat(me.headers().firstValue("Content-Type")).hasValueSatisfying(t -> t.contains("problem+json"));
    }

    @Test
    void anExpiredAccessTokenSaysSoAndARefreshContinuesTheSession() {
        BrowserClient b = signedIn("ada");
        clock.advance(Duration.ofMinutes(16));
        HttpResponse<String> expired = b.get("/api/me");
        assertThat(expired.statusCode()).isEqualTo(401);
        assertThat(expired.body()).contains("auth.token_expired");

        String oldRefresh = b.cookies().get("oa_refresh");
        HttpResponse<String> refresh = b.post("/api/auth/refresh");
        assertThat(refresh.statusCode()).isEqualTo(204);
        assertThat(b.cookies().get("oa_refresh")).isNotEqualTo(oldRefresh);
        assertThat(b.get("/api/me").statusCode()).isEqualTo(200);
    }

    @Test
    void refreshAndSignOutNeedTheCsrfHeader() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        assertThat(b.postWithoutCsrf("/api/auth/refresh").statusCode()).isEqualTo(403);
        assertThat(b.postWithoutCsrf("/api/auth/logout").statusCode()).isEqualTo(403);
        assertThat(b.get("/api/me").statusCode()).isEqualTo(200);
    }

    /** A page reads the token, then the answer of a read arrives, then its write leaves: the token must still match. */
    @Test
    void aWriteSentWhileReadsAreAnsweredIsNotRefused() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        String readByThePage = b.cookies().get("XSRF-TOKEN");
        assertThat(readByThePage).isNotBlank();
        int before = b.setCookieHeaders().size();

        assertThat(b.get("/api/me").statusCode()).isEqualTo(200);
        assertThat(b.get("/api/workspaces").statusCode()).isEqualTo(200);

        assertThat(b.setCookieHeaders().subList(before, b.setCookieHeaders().size()))
                .noneMatch(header -> header.startsWith("XSRF-TOKEN="));
        assertThat(b.postWithCsrf("/api/auth/refresh", readByThePage).statusCode()).isEqualTo(204);
    }

    @Test
    void aWriteWithAnotherCsrfTokenIsRefused() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        assertThat(b.postWithCsrf("/api/auth/refresh", UUID.randomUUID().toString()).statusCode()).isEqualTo(403);
    }

    /** A token planted in the browser before the sign-in must be worthless after it. */
    @Test
    void signingInReplacesTheCsrfToken() {
        BrowserClient b = browser();
        b.ensureCsrf();
        String planted = b.cookies().get("XSRF-TOKEN");
        assertThat(planted).isNotBlank();
        b.signInWithGoogle("ada", "ada@example.com");
        b.ensureCsrf();
        assertThat(b.cookies().get("XSRF-TOKEN")).isNotBlank().isNotEqualTo(planted);
        assertThat(b.postWithCsrf("/api/auth/refresh", planted).statusCode()).isEqualTo(403);
    }

    @Test
    void twoRefreshesAtOnceGiveOneNewPairAndOneSupersededAnswer() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        BrowserClient tab1 = b.copy();
        BrowserClient tab2 = b.copy();
        var first = CompletableFuture.supplyAsync(() -> tab1.post("/api/auth/refresh"));
        var second = CompletableFuture.supplyAsync(() -> tab2.post("/api/auth/refresh"));
        List<Integer> statuses = List.of(first.join().statusCode(), second.join().statusCode());
        assertThat(statuses).containsExactlyInAnyOrder(204, 409);
        BrowserClient winner = first.join().statusCode() == 204 ? tab1 : tab2;
        BrowserClient loser = winner == tab1 ? tab2 : tab1;
        assertThat((winner == tab1 ? first : second).join().body()).isEmpty();
        assertThat((loser == tab1 ? first : second).join().body()).contains("auth.refresh_superseded");
        assertThat(winner.get("/api/me").statusCode()).isEqualTo(200);
        assertThat(loser.get("/api/me").statusCode()).isEqualTo(200);
    }

    @Test
    void aReplayedRefreshTokenEndsEverySessionOfThatSignIn() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        BrowserClient thief = b.copy();
        assertThat(b.post("/api/auth/refresh").statusCode()).isEqualTo(204);
        clock.advance(Duration.ofSeconds(11));
        HttpResponse<String> replay = thief.post("/api/auth/refresh");
        assertThat(replay.statusCode()).isEqualTo(401);
        assertThat(b.get("/api/me").statusCode()).isEqualTo(401);
        assertThat(b.post("/api/auth/refresh").statusCode()).isEqualTo(401);
    }

    @Test
    void signingOutStopsACopyOfTheCookiesAndLeavesMachinesAlone() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        var machine = connectMachine(b, UUID.randomUUID(), null);
        BrowserClient copy = b.copy();

        HttpResponse<String> out = b.post("/api/auth/logout");
        assertThat(out.statusCode()).isEqualTo(204);
        assertThat(b.lastSetCookie("oa_access").orElseThrow()).contains("Max-Age=0");
        assertThat(b.lastSetCookie("oa_refresh").orElseThrow()).contains("Max-Age=0");
        assertThat(copy.get("/api/me").statusCode()).isEqualTo(401);
        assertThat(copy.post("/api/auth/refresh").statusCode()).isEqualTo(401);
        assertThat(cli().get("/api/daemon/me", machine.text("accessToken")).status()).isEqualTo(200);
    }

    @Test
    void aBrowserTokenIsRefusedOnTheDaemonApiAndACookieIsIgnoredThere() {
        BrowserClient b = signedIn("ada");
        String webAccess = b.cookies().get("oa_access");
        assertThat(cli().get("/api/daemon/me", webAccess).status()).isEqualTo(401);
        HttpResponse<String> withCookie = b.get("/api/daemon/me");
        assertThat(withCookie.statusCode()).isEqualTo(401);
    }

    @Test
    void aMachineTokenIsRefusedOnTheBrowserApi() {
        BrowserClient b = signedIn("ada");
        var machine = connectMachine(b, UUID.randomUUID(), null);
        String machineAccess = machine.text("accessToken");
        CliClient.Response asBearer = cli().get("/api/me", machineAccess);
        assertThat(asBearer.status()).isEqualTo(401);
        BrowserClient forged = browser();
        forged.cookies().put("oa_access", machineAccess);
        assertThat(forged.get("/api/me").statusCode()).isEqualTo(401);
    }

    @Test
    void theRefreshCookieCannotBeUsedAsTheAccessCookie() {
        BrowserClient b = signedIn("ada");
        BrowserClient forged = browser();
        forged.cookies().put("oa_access", b.cookies().get("oa_refresh"));
        assertThat(forged.get("/api/me").statusCode()).isEqualTo(401);
    }
}
