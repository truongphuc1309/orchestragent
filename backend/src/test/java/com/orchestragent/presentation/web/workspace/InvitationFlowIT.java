package com.orchestragent.presentation.web.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Mailpit;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** An invitation from the email to the members list, with the real sign-in, and the accounts it does not let in. */
class InvitationFlowIT extends IntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static JsonNode json(HttpResponse<String> response) {
        return JSON.readTree(response.body());
    }

    private static String key() {
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + ThreadLocalRandom.current().nextInt(26)));
        }
        return key.toString();
    }

    /** A new person signed in with exactly this email. */
    private BrowserClient signedInAs(String email) {
        return signedInAs("sub-" + UUID.randomUUID(), email);
    }

    /** A fresh sign-in of this Google account (after the clock moved past the session's life). */
    private BrowserClient signedInAs(String subject, String email) {
        BrowserClient b = browser();
        b.signInWithGoogle(subject, email);
        return b;
    }

    private static String invitationIdFromTheEmailTo(String address) {
        List<Mailpit.Email> emails = await().atMost(Duration.ofSeconds(30)).until(() -> Mailpit.to(address),
                list -> !list.isEmpty());
        return emails.getLast().invitationId();
    }

    @Test
    void theInvitedPersonJoinsFromTheEmailLinkWithTheInvitedRole() {
        BrowserClient ana = signedIn("ana");
        String ws = json(ana.post("/api/workspaces", "{\"name\": \"Acme\", \"key\": \"" + key() + "\"}")).get("id")
                .asString();
        String lenaEmail = "lena-" + UUID.randomUUID() + "@acme.dev";
        assertThat(ana.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"" + lenaEmail.toUpperCase() + "\", \"role\": \"admin\"}]}")
                .statusCode()).isEqualTo(201);

        String invitation = invitationIdFromTheEmailTo(lenaEmail);
        BrowserClient lena = signedInAs(lenaEmail);

        JsonNode mine = json(lena.get("/api/me/invitations"));
        assertThat(mine).hasSize(1);
        assertThat(mine.get(0).get("workspaceName").asString()).isEqualTo("Acme");
        assertThat(mine.get(0).get("inviterName").asString()).isEqualTo("Test User");
        assertThat(mine.get(0).get("memberCount").asInt()).isEqualTo(1);

        JsonNode page = json(lena.get("/api/invitations/" + invitation));
        assertThat(page.get("state").asString()).isEqualTo("valid");
        assertThat(page.get("role").asString()).isEqualTo("admin");
        assertThat(page.get("invitedEmail").asString()).isEqualTo(lenaEmail);

        HttpResponse<String> accepted = lena.post("/api/invitations/" + invitation + "/accept");
        assertThat(accepted.statusCode()).isEqualTo(200);
        assertThat(json(accepted).get("id").asString()).isEqualTo(ws);
        assertThat(json(accepted).get("role").asString()).isEqualTo("admin");

        JsonNode members = json(ana.get("/api/workspaces/" + ws + "/members"));
        assertThat(members).extracting(m -> m.get("email").asString()).contains(lenaEmail);
        assertThat(json(lena.get("/api/workspaces")).get(0).get("id").asString()).isEqualTo(ws);
        assertThat(json(lena.get("/api/invitations/" + invitation)).get("state").asString()).isEqualTo("joined");
        assertThat(json(lena.get("/api/me/invitations"))).isEmpty();
    }

    @Test
    void anotherAccountSeesBothAddressesAndCannotJoin() {
        BrowserClient ana = signedIn("ana");
        String ws = json(ana.post("/api/workspaces", "{\"name\": \"Acme\", \"key\": \"" + key() + "\"}")).get("id")
                .asString();
        String invited = "an-" + UUID.randomUUID() + "@company.example";
        ana.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"" + invited + "\", \"role\": \"member\"}]}");
        String invitation = invitationIdFromTheEmailTo(invited);

        String personal = "an.personal-" + UUID.randomUUID() + "@gmail.example";
        BrowserClient wrong = signedInAs(personal);
        JsonNode page = json(wrong.get("/api/invitations/" + invitation));
        assertThat(page.get("state").asString()).isEqualTo("other_account");
        assertThat(page.get("invitedEmail").asString()).isEqualTo(invited);
        assertThat(page.get("yourEmail").asString()).isEqualTo(personal);

        HttpResponse<String> refused = wrong.post("/api/invitations/" + invitation + "/accept");
        assertThat(refused.statusCode()).isEqualTo(403);
        assertThat(json(refused).get("code").asString()).isEqualTo("invitation.other_account");
        assertThat(json(ana.get("/api/workspaces/" + ws + "/members"))).hasSize(1);
        assertThat(wrong.get("/api/invitations/" + UUID.randomUUID()).statusCode()).isEqualTo(404);
    }

    @Test
    void anExpiredOrRevokedLinkSaysSoAndLetsNobodyIn() {
        String anaSubject = "sub-" + UUID.randomUUID();
        String anaEmail = "ana-" + UUID.randomUUID() + "@acme.dev";
        BrowserClient ana = signedInAs(anaSubject, anaEmail);
        String ws = json(ana.post("/api/workspaces", "{\"name\": \"Acme\", \"key\": \"" + key() + "\"}")).get("id")
                .asString();
        String email = "late-" + UUID.randomUUID() + "@acme.dev";
        ana.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"" + email + "\", \"role\": \"member\"}]}");
        String invitation = invitationIdFromTheEmailTo(email);

        // Sessions last 15 minutes: both people sign in again after the 8 days.
        clock.advance(Duration.ofDays(8));
        ana = signedInAs(anaSubject, anaEmail);
        BrowserClient late = signedInAs(email);
        assertThat(json(late.get("/api/invitations/" + invitation)).get("state").asString()).isEqualTo("expired");
        HttpResponse<String> expired = late.post("/api/invitations/" + invitation + "/accept");
        assertThat(json(expired).get("code").asString()).isEqualTo("invitation.expired");
        assertThat(json(ana.get("/api/workspaces/" + ws + "/invitations")).get(0).get("expired").asBoolean()).isTrue();

        ana.delete("/api/workspaces/" + ws + "/invitations/" + invitation);
        assertThat(json(late.get("/api/invitations/" + invitation)).get("state").asString()).isEqualTo("revoked");
        assertThat(json(late.post("/api/invitations/" + invitation + "/accept")).get("code").asString())
                .isEqualTo("invitation.revoked");
        assertThat(json(late.get("/api/workspaces"))).isEmpty();
    }
}
