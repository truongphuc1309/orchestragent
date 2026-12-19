package com.orchestragent.presentation.daemon;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.CliClient.Response;
import com.orchestragent.support.IntegrationTest;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What orchestragent workspace list, view and members get from the server, and that a machine can only look. */
class DaemonWorkspaceIT extends IntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String WORKSPACES = "/api/daemon/workspaces";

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

    private static String create(BrowserClient b, String name) {
        HttpResponse<String> created = b.post("/api/workspaces", CliClient.json("name", name, "key", key()));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json(created).get("id").asString();
    }

    /** A second person who joined the workspace as a member through a real invitation. */
    private BrowserClient joined(BrowserClient owner, String ws) {
        BrowserClient person = signedIn("member");
        String email = json(person.get("/api/me")).get("email").asString();
        HttpResponse<String> invited = owner.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"" + email + "\", \"role\": \"member\"}]}");
        assertThat(invited.statusCode()).as(invited.body()).isEqualTo(201);
        String invitation = json(invited).get(0).get("id").asString();
        assertThat(person.post("/api/invitations/" + invitation + "/accept").statusCode()).isEqualTo(200);
        return person;
    }

    private String machineOf(BrowserClient person) {
        return connectMachine(person, UUID.randomUUID(), null).text("accessToken");
    }

    private List<String> listed(String token) {
        Response list = cli().get(WORKSPACES, token);
        assertThat(list.status()).isEqualTo(200);
        return StreamSupport.stream(list.body().spliterator(), false).map(w -> w.get("id").asString()).toList();
    }

    private void notFound(String token, String id) {
        for (String what : List.of("/overview", "/members")) {
            Response answer = cli().get(WORKSPACES + "/" + id + what, token);
            assertThat(answer.status()).as(what).isEqualTo(404);
            assertThat(answer.code()).isEqualTo("workspace.not_found");
            assertThat(answer.text("detail")).isEqualTo("Workspace not found.");
        }
    }

    @Test
    void theListHoldsOnlyThePersonsWorkspacesWithTheirRoleLastOpenedFirst() {
        BrowserClient ana = signedIn("ana");
        String acme = create(ana, "Acme");
        BrowserClient lena = joined(ana, acme);
        String studio = create(lena, "Studio Nine");
        create(ana, "Not Lena's");
        String token = machineOf(lena);

        JsonNode list = cli().get(WORKSPACES, token).body();
        assertThat(list).hasSize(2);
        assertThat(list.get(0).get("id").asString()).isEqualTo(studio);
        assertThat(list.get(0).get("name").asString()).isEqualTo("Studio Nine");
        assertThat(list.get(0).get("role").asString()).isEqualTo("owner");
        assertThat(list.get(1).get("id").asString()).isEqualTo(acme);
        assertThat(list.get(1).get("role").asString()).isEqualTo("member");

        assertThat(lena.post("/api/workspaces/" + acme + "/opened").statusCode()).isEqualTo(204);
        assertThat(listed(token)).containsExactly(acme, studio);
    }

    @Test
    void aPersonWithoutWorkspacesGetsAnEmptyList() {
        assertThat(listed(machineOf(signedIn("new")))).isEmpty();
    }

    @Test
    void theOverviewIsTheOneOfTheWebApp() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        BrowserClient lena = joined(ana, ws);
        assertThat(ana.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"sam@acme.dev\", \"role\": \"member\"}]}").statusCode()).isEqualTo(201);

        JsonNode machine = cli().get(WORKSPACES + "/" + ws + "/overview", machineOf(lena)).body();
        assertThat(machine.get("members").asInt()).isEqualTo(2);
        assertThat(machine.get("pendingInvitations").asInt()).isEqualTo(1);
        assertThat(machine.get("owners")).hasSize(1);
        JsonNode web = json(lena.get("/api/workspaces/" + ws + "/overview"));
        for (String count : List.of("members", "pendingInvitations", "projects", "openIssues", "agents",
                "machinesOnline")) {
            assertThat(machine.get(count).asInt()).as(count).isEqualTo(web.get(count).asInt());
        }
        assertThat(machine.get("owners").get(0).get("id").asString())
                .isEqualTo(web.get("owners").get(0).get("id").asString());
        assertThat(machine.get("owners").get(0).get("displayName").asString())
                .isEqualTo(web.get("owners").get(0).get("displayName").asString());
    }

    @Test
    void aPlainMemberGetsTheMembersOfTheWebAppInTheSameOrder() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        BrowserClient lena = joined(ana, ws);
        BrowserClient bob = joined(ana, ws);
        String bobId = json(bob.get("/api/me")).get("id").asString();
        assertThat(ana.patch("/api/workspaces/" + ws + "/members/" + bobId, "{\"role\": \"admin\"}").statusCode())
                .isEqualTo(200);

        JsonNode machine = cli().get(WORKSPACES + "/" + ws + "/members", machineOf(lena)).body();
        assertThat(StreamSupport.stream(machine.spliterator(), false).map(m -> m.get("role").asString()))
                .containsExactly("owner", "admin", "member");
        JsonNode web = json(lena.get("/api/workspaces/" + ws + "/members"));
        assertThat(machine).hasSize(web.size());
        for (int i = 0; i < web.size(); i++) {
            for (String field : List.of("userId", "displayName", "email", "role", "joinedAt")) {
                assertThat(machine.get(i).get(field).asString()).as(i + " " + field)
                        .isEqualTo(web.get(i).get(field).asString());
            }
        }
    }

    @Test
    void outsidersAndRemovedMembersGetTheSameAnswerAsForAnUnknownWorkspace() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String stranger = machineOf(signedIn("stranger"));
        notFound(stranger, ws);
        notFound(stranger, UUID.randomUUID().toString());

        BrowserClient lena = joined(ana, ws);
        String token = machineOf(lena);
        assertThat(listed(token)).containsExactly(ws);
        String lenaId = json(lena.get("/api/me")).get("id").asString();
        assertThat(ana.delete("/api/workspaces/" + ws + "/members/" + lenaId).statusCode()).isEqualTo(204);
        notFound(token, ws);
        assertThat(listed(token)).isEmpty();
    }

    @Test
    void theEndpointsNeedAMachinesTokenAndABrowserSessionIsNotOne() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        for (String path : List.of(WORKSPACES, WORKSPACES + "/" + ws + "/overview",
                WORKSPACES + "/" + ws + "/members")) {
            assertThat(cli().get(path, null).status()).as(path).isEqualTo(401);
            assertThat(ana.get(path).statusCode()).as(path).isEqualTo(401);
        }
    }

    @Test
    void aMachineCannotChangeAWorkspaceAndLookingDoesNotCountAsOpening() {
        BrowserClient ana = signedIn("ana");
        String acme = create(ana, "Acme");
        String studio = create(ana, "Studio Nine");
        String token = machineOf(ana);

        Response rename = cli().send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/workspaces/" + acme))
                .header("Content-Type", "application/json").header("Authorization", "Bearer " + token)
                // A matching CSRF pair, so that the refusal is about the sign-in and not about CSRF.
                .header("Cookie", "XSRF-TOKEN=t").header("X-XSRF-TOKEN", "t")
                .method("PATCH", HttpRequest.BodyPublishers.ofString("{\"name\": \"Hijacked\"}")));
        assertThat(rename.status()).isEqualTo(401);

        assertThat(cli().get(WORKSPACES + "/" + acme + "/overview", token).status()).isEqualTo(200);
        JsonNode mine = json(ana.get("/api/workspaces"));
        assertThat(mine.get(0).get("id").asString()).isEqualTo(studio);
        assertThat(mine.get(1).get("name").asString()).isEqualTo("Acme");
    }
}
