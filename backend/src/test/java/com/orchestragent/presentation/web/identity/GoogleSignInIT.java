package com.orchestragent.presentation.web.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.IntegrationTest;
import java.net.URI;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class GoogleSignInIT extends IntegrationTest {

    private int usersWithSubject(String subject) {
        return jdbc.sql("select count(*) from identity.users where google_subject = ?").param(subject)
                .query(Integer.class).single();
    }

    @Test
    void aFirstSignInGetsBothCookiesWithTheRightFlagsAndGoesBackToTheRequestedPage() {
        BrowserClient b = browser();
        String subject = "sub-" + UUID.randomUUID();
        HttpResponse<String> done = b.signInWithGoogle(subject,
                BrowserClient.claims("ada@example.com", true, "Ada Lovelace"), "/w/demo/issues?view=board");

        assertThat(done.statusCode()).isEqualTo(302);
        assertThat(done.headers().firstValue("Location")).hasValue("http://localhost:5173/w/demo/issues?view=board");
        String access = b.lastSetCookie("oa_access").orElseThrow();
        String refresh = b.lastSetCookie("oa_refresh").orElseThrow();
        assertThat(access).contains("Path=/api;").contains("HttpOnly").contains("SameSite=Lax");
        assertThat(refresh).contains("Path=/api/auth;").contains("HttpOnly").contains("SameSite=Lax")
                .contains("Max-Age=604800");
        assertThat(b.lastSetCookie("oa_oauth2").orElseThrow()).contains("Max-Age=0");
        assertThat(b.setCookieHeaders()).noneMatch(h -> h.startsWith("JSESSIONID"));
        assertThat(usersWithSubject(subject)).isEqualTo(1);

        HttpResponse<String> me = b.get("/api/me");
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(me.body()).contains("\"email\":\"ada@example.com\"").contains("Ada Lovelace");
        assertThat(b.setCookieHeaders()).noneMatch(h -> h.startsWith("JSESSIONID"));
    }

    @Test
    void aForeignReturnAddressIsReplacedByTheHomePage() {
        for (String foreign : new String[] {"//evil.com/x", "https://evil.com", "/\\evil.com"}) {
            HttpResponse<String> done = browser().signInWithGoogle("sub-" + UUID.randomUUID(),
                    BrowserClient.claims("ada@example.com", true, "Ada"), foreign);
            assertThat(done.headers().firstValue("Location")).as(foreign).hasValue("http://localhost:5173/");
        }
    }

    @Test
    void cancellingAtGoogleComesBackToTheSignInPageWithoutAnAccount() {
        BrowserClient b = browser();
        HttpResponse<String> toGoogle = b.get("/oauth2/authorization/google?returnTo=/x");
        String state = queryParam(toGoogle.headers().firstValue("Location").orElseThrow(), "state");
        HttpResponse<String> back = b.get("/login/oauth2/code/google?error=access_denied&state=" + state);
        assertThat(back.headers().firstValue("Location")).hasValue("http://localhost:5173/sign-in?error=cancelled");
        assertThat(b.cookies()).doesNotContainKeys("oa_access", "oa_refresh");
    }

    @Test
    void anUnverifiedEmailIsRefusedAndNoAccountIsCreated() {
        BrowserClient b = browser();
        String subject = "sub-" + UUID.randomUUID();
        HttpResponse<String> done = b.signInWithGoogle(subject,
                BrowserClient.claims("eve@example.com", false, "Eve"), "/");
        assertThat(done.headers().firstValue("Location"))
                .hasValue("http://localhost:5173/sign-in?error=unverified_email");
        assertThat(b.cookies()).doesNotContainKeys("oa_access", "oa_refresh");
        assertThat(usersWithSubject(subject)).isZero();
    }

    @Test
    void theCallbackWithoutTheStartingCookieIsRefused() {
        BrowserClient b = browser();
        HttpResponse<String> toGoogle = b.get("/oauth2/authorization/google");
        String state = queryParam(toGoogle.headers().firstValue("Location").orElseThrow(), "state");
        BrowserClient other = browser();
        HttpResponse<String> back = other.get("/login/oauth2/code/google?code=stolen&state=" + state);
        assertThat(back.headers().firstValue("Location")).hasValue("http://localhost:5173/sign-in?error=failed");
        assertThat(other.cookies()).doesNotContainKeys("oa_access", "oa_refresh");
    }

    @Test
    void theAccountFollowsTheGoogleSubjectWhenTheEmailChangesOnGooglesSide() {
        String subject = "sub-" + UUID.randomUUID();
        browser().signInWithGoogle(subject, BrowserClient.claims("old@example.com", true, "Ada"), "/");
        BrowserClient b = browser();
        b.signInWithGoogle(subject, BrowserClient.claims("new@example.com", true, "Ada"), "/");
        assertThat(usersWithSubject(subject)).isEqualTo(1);
        assertThat(b.get("/api/me").body()).contains("new@example.com");
    }

    @Test
    void twoGoogleAccountsWithTheSameEmailGetTwoAccounts() {
        String email = "shared-" + UUID.randomUUID() + "@example.com";
        BrowserClient a = browser();
        a.signInWithGoogle("sub-" + UUID.randomUUID(), BrowserClient.claims(email, true, "A"), "/");
        BrowserClient b = browser();
        b.signInWithGoogle("sub-" + UUID.randomUUID(), BrowserClient.claims(email, true, "B"), "/");
        assertThat(jdbc.sql("select count(*) from identity.users where email = ?").param(email)
                .query(Integer.class).single()).isEqualTo(2);
        assertThat(a.get("/api/me").body()).isNotEqualTo(b.get("/api/me").body());
    }

    static String queryParam(String url, String name) {
        for (String part : URI.create(url).getRawQuery().split("&")) {
            if (part.startsWith(name + "=")) {
                return part.substring(name.length() + 1);
            }
        }
        throw new IllegalArgumentException(name);
    }
}
