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

/** orchestragent project ... and status ...: what a machine's sign-in may change, and what it still may not. */
class DaemonIssueIT extends IntegrationTest {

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

    private static String create(BrowserClient b, String name) {
        HttpResponse<String> created = b.post("/api/workspaces", CliClient.json("name", name, "key", key()));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json(created).get("id").asString();
    }

    private static String idOf(BrowserClient b) {
        return json(b.get("/api/me")).get("id").asString();
    }

    /** A second person who joined the workspace through a real invitation. */
    private BrowserClient joined(BrowserClient owner, String ws, String role) {
        BrowserClient person = signedIn("member");
        String email = json(person.get("/api/me")).get("email").asString();
        HttpResponse<String> invited = owner.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"" + email + "\", \"role\": \"" + role + "\"}]}");
        assertThat(invited.statusCode()).as(invited.body()).isEqualTo(201);
        String invitation = json(invited).get(0).get("id").asString();
        assertThat(person.post("/api/invitations/" + invitation + "/accept").statusCode()).isEqualTo(200);
        return person;
    }

    private String machineOf(BrowserClient person) {
        return connectMachine(person, UUID.randomUUID(), null).text("accessToken");
    }

    private static List<String> each(JsonNode list, String field) {
        return StreamSupport.stream(list.spliterator(), false).map(n -> n.get(field).asString()).toList();
    }

    private List<Response> everyChange(String token, String base, String statusId) {
        CliClient cli = cli();
        return List.of(
                cli.change("POST", base + "/projects", token, CliClient.json("name", "Mine", "key", "MINE")),
                cli.change("PATCH", base + "/projects/WEB", token, CliClient.json("name", "Mine")),
                cli.change("POST", base + "/projects/WEB/archive", token, null),
                cli.change("POST", base + "/projects/WEB/restore", token, null),
                cli.change("POST", base + "/statuses", token,
                        CliClient.json("name", "Mine", "color", "red", "category", "todo")),
                cli.change("PATCH", base + "/statuses/" + statusId, token, CliClient.json("name", "Mine")),
                cli.change("POST", base + "/statuses/" + statusId + "/move", token, CliClient.json("direction", "down")),
                cli.change("DELETE", base + "/statuses/" + statusId, token, null));
    }

    @Test
    void theMachineOfAnAdminChangesProjectsAndStatusesForTheWebAppToo() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String token = machineOf(joined(ana, ws, "admin"));
        String base = "/api/daemon/workspaces/" + ws;
        String web = "/api/workspaces/" + ws;

        Response created = cli().change("POST", base + "/projects", token,
                CliClient.json("name", "Website", "key", "WEB", "description", "Public site"));
        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("key")).isEqualTo("WEB");
        assertThat(cli().change("PATCH", base + "/projects/web", token, CliClient.json("name", "Site")).text("description"))
                .isEqualTo("Public site");
        assertThat(each(json(ana.get(web + "/projects")), "name")).containsExactly("Site");
        assertThat(cli().change("POST", base + "/projects/WEB/archive", token, null).body().get("archived").asBoolean())
                .isTrue();
        assertThat(cli().change("POST", base + "/projects/WEB/restore", token, null).body().get("archived").asBoolean())
                .isFalse();

        Response review = cli().change("POST", base + "/statuses", token,
                CliClient.json("name", "Code review", "color", "purple", "category", "in_progress"));
        assertThat(review.status()).isEqualTo(201);
        String status = base + "/statuses/" + review.text("id");
        assertThat(each(cli().change("POST", status + "/move", token, CliClient.json("direction", "up")).body(), "name"))
                .containsExactly("To do", "Code review", "In Progress", "Done");
        assertThat(cli().change("PATCH", status, token, CliClient.json("color", "teal")).text("color")).isEqualTo("teal");
        assertThat(each(json(ana.get(web + "/statuses")), "name"))
                .isEqualTo(each(cli().get(base + "/statuses", token).body(), "name"));
        assertThat(cli().change("DELETE", status, token, null).status()).isEqualTo(204);
        assertThat(json(ana.get(web + "/statuses"))).hasSize(3);

        assertThat(jdbc.sql("select distinct created_by from issue.projects where workspace_id = ?")
                .param(UUID.fromString(ws)).query(String.class).single()).isNotEqualTo(idOf(ana)).isNotEqualTo("system");
    }

    /** orchestragent status delete cannot say where issues go yet, so nothing is moved behind anybody's back. */
    @Test
    void aStatusWithIssuesIsCountedAndNotDeletedByAMachine() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String token = machineOf(ana);
        String base = "/api/daemon/workspaces/" + ws;
        String web = "/api/workspaces/" + ws;
        String review = cli().change("POST", base + "/statuses", token,
                CliClient.json("name", "Code review", "color", "purple", "category", "in_progress")).text("id");
        cli().change("POST", base + "/projects", token, CliClient.json("name", "Website", "key", "WEB"));
        assertThat(ana.post(web + "/issues", CliClient.json("project", "WEB", "title", "Work", "statusId", review))
                .statusCode()).isEqualTo(201);

        assertThat(cli().get(base + "/projects", token).body().get(0).get("issueCount").asInt()).isEqualTo(1);
        assertThat(cli().get(base + "/statuses", token).body().get(2).get("issueCount").asInt()).isEqualTo(1);
        Response refused = cli().change("DELETE", base + "/statuses/" + review, token, null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.code()).isEqualTo("status.in_use");
        assertThat(cli().change("DELETE", base + "/statuses/" + review + "?moveIssuesTo=" + UUID.randomUUID(), token, null)
                .code()).as("not part of the daemon API").isEqualTo("status.in_use");
        assertThat(json(ana.get(web + "/statuses"))).hasSize(4);
    }

    @Test
    void theMachineHasTheRoleItsPersonHasNow() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        assertThat(ana.post("/api/workspaces/" + ws + "/projects", CliClient.json("name", "Website", "key", "WEB"))
                .statusCode()).isEqualTo(201);
        BrowserClient lena = joined(ana, ws, "admin");
        String token = machineOf(lena);
        String base = "/api/daemon/workspaces/" + ws;
        String todo = cli().get(base + "/statuses", token).body().get(0).get("id").asString();
        assertThat(cli().change("PATCH", base + "/projects/WEB", token, CliClient.json("name", "Site")).status())
                .isEqualTo(200);

        String member = "/api/workspaces/" + ws + "/members/" + idOf(lena);
        assertThat(ana.patch(member, CliClient.json("role", "member")).statusCode()).isEqualTo(200);
        List<Response> refused = everyChange(token, base, todo);
        for (int i = 0; i < refused.size(); i++) {
            assertThat(refused.get(i).status()).isEqualTo(403);
            assertThat(refused.get(i).code()).isEqualTo(i < 4 ? "project.forbidden" : "status.forbidden");
        }
        assertThat(each(cli().get(base + "/projects", token).body(), "name")).containsExactly("Site");

        assertThat(ana.delete(member).statusCode()).isEqualTo(204);
        for (String id : List.of(ws, UUID.randomUUID().toString())) {
            String theirs = "/api/daemon/workspaces/" + id;
            assertThat(cli().get(theirs + "/projects", token).code()).isEqualTo("workspace.not_found");
            assertThat(cli().get(theirs + "/statuses", token).code()).isEqualTo("workspace.not_found");
            assertThat(everyChange(token, theirs, todo)).allSatisfy(r -> {
                assertThat(r.status()).isEqualTo(404);
                assertThat(r.code()).isEqualTo("workspace.not_found");
            });
        }
    }

    @Test
    void aBrowserSessionAndADisconnectedMachineAreRefused() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String base = "/api/daemon/workspaces/" + ws;
        assertThat(ana.get(base + "/projects").statusCode()).isEqualTo(401);
        assertThat(ana.post(base + "/projects", CliClient.json("name", "Website", "key", "WEB")).statusCode())
                .isEqualTo(401);

        Response pair = connectMachine(ana, UUID.randomUUID(), null);
        String token = pair.text("accessToken");
        assertThat(cli().get(base + "/projects", token).status()).isEqualTo(200);
        cli().post("/api/auth/token/revoke", CliClient.json("refreshToken", pair.text("refreshToken")));
        String some = UUID.randomUUID().toString();
        assertThat(everyChange(token, base, some)).allSatisfy(r -> assertThat(r.status()).isEqualTo(401));
        assertThat(json(ana.get("/api/workspaces/" + ws + "/projects"))).isEmpty();
    }

    @Test
    void aMachineStillChangesNothingElseOfTheWorkspace() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String lena = idOf(joined(ana, ws, "member"));
        String token = machineOf(ana);
        String web = "http://localhost:" + port + "/api/workspaces/" + ws;
        record Attempt(String method, String url, String body) {
        }
        for (Attempt a : List.of(
                new Attempt("PATCH", web, CliClient.json("name", "Hijacked")),
                new Attempt("PATCH", web + "/members/" + lena, CliClient.json("role", "owner")),
                new Attempt("POST", web + "/invitations",
                        "{\"invitations\": [{\"email\": \"x@y.dev\", \"role\": \"admin\"}]}"),
                new Attempt("POST", web + "/projects", CliClient.json("name", "Website", "key", "WEB")))) {
            for (String url : List.of(a.url(), a.url().replace("/api/workspaces", "/api/daemon/workspaces"))) {
                if (url.endsWith("/projects") && url.contains("/daemon/")) {
                    continue;
                }
                Response answer = cli().send(HttpRequest.newBuilder(URI.create(url))
                        .header("Content-Type", "application/json").header("Authorization", "Bearer " + token)
                        // A matching CSRF pair, so that the refusal is about the sign-in and not about CSRF.
                        .header("Cookie", "XSRF-TOKEN=t").header("X-XSRF-TOKEN", "t")
                        .method(a.method(), HttpRequest.BodyPublishers.ofString(a.body())));
                assertThat(answer.status()).as(a.method() + " " + url).isIn(401, 404, 405);
            }
        }
        assertThat(json(ana.get("/api/workspaces")).get(0).get("name").asString()).isEqualTo("Acme");
        assertThat(each(json(ana.get("/api/workspaces/" + ws + "/members")), "role")).containsExactly("owner", "member");
        assertThat(json(ana.get("/api/workspaces/" + ws + "/projects"))).isEmpty();
    }
}
