package com.orchestragent.presentation.web.issue;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.CliClient;
import com.orchestragent.support.IntegrationTest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The browser API of projects and statuses: answers, refusals and who may call what. */
class IssueApiIT extends IntegrationTest {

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

    private static void refused(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(json(response).get("code").asString()).isEqualTo(code);
    }

    private static List<String> each(HttpResponse<String> response, String field) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return StreamSupport.stream(json(response).spliterator(), false).map(n -> n.get(field).asString()).toList();
    }

    private static List<HttpResponse<String>> everyChange(BrowserClient b, String base, String statusId) {
        return List.of(
                b.post(base + "/projects", CliClient.json("name", "Mine", "key", "MINE")),
                b.patch(base + "/projects/WEB", CliClient.json("name", "Mine")),
                b.post(base + "/projects/WEB/archive"),
                b.post(base + "/projects/WEB/restore"),
                b.post(base + "/statuses", CliClient.json("name", "Mine", "color", "red", "category", "todo")),
                b.patch(base + "/statuses/" + statusId, CliClient.json("name", "Mine")),
                b.post(base + "/statuses/" + statusId + "/move", CliClient.json("direction", "down")),
                b.delete(base + "/statuses/" + statusId));
    }

    @Test
    void projectsAreCreatedListedEditedArchivedAndRestored() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String projects = "/api/workspaces/" + ws + "/projects";
        assertThat(json(ana.get(projects))).isEmpty();

        HttpResponse<String> created = ana.post(projects, CliClient.json("name", " Website ", "key", "web"));
        assertThat(created.statusCode()).isEqualTo(201);
        JsonNode web = json(created);
        assertThat(web.get("key").asString()).isEqualTo("WEB");
        assertThat(web.get("name").asString()).isEqualTo("Website");
        assertThat(web.get("description").asString()).isEmpty();
        assertThat(web.get("archived").asBoolean()).isFalse();
        assertThat(web.get("issueCount").asInt()).isZero();
        assertThat(web.get("createdAt").asString()).isNotBlank();
        assertThat(ana.post(projects, CliClient.json("name", "Api", "key", "API", "description", "Public")).statusCode())
                .isEqualTo(201);

        JsonNode edited = json(ana.patch(projects + "/api", CliClient.json("name", "Public API")));
        assertThat(edited.get("name").asString()).isEqualTo("Public API");
        assertThat(edited.get("description").asString()).isEqualTo("Public");

        assertThat(json(ana.post(projects + "/API/archive")).get("archived").asBoolean()).isTrue();
        assertThat(each(ana.get(projects), "key")).containsExactly("WEB", "API");
        refused(ana.patch(projects + "/API", CliClient.json("name", "Late")), 409, "project.archived");
        refused(ana.post(projects, CliClient.json("name", "Other", "key", "API")), 409, "project.key_taken");
        JsonNode overview = json(ana.get("/api/workspaces/" + ws + "/overview"));
        assertThat(overview.get("projects").asInt()).isEqualTo(1);
        assertThat(overview.get("archivedProjects").asInt()).isEqualTo(1);

        assertThat(json(ana.post(projects + "/API/restore")).get("archived").asBoolean()).isFalse();
        assertThat(each(ana.get(projects), "key")).containsExactly("API", "WEB");

        refused(ana.post(projects, CliClient.json("name", "", "key", "NEW")), 400, "project.invalid_name");
        refused(ana.post(projects, CliClient.json("name", "New", "key", "N1")), 400, "project.invalid_key");
        refused(ana.post(projects, CliClient.json("name", "New", "key", "NEW", "description", "x".repeat(2_001))), 400,
                "project.invalid_description");
        refused(ana.patch(projects + "/NOPE", CliClient.json("name", "x")), 404, "project.not_found");
        refused(ana.post(projects + "/n-1/archive"), 404, "project.not_found");
    }

    @Test
    void statusesStartWithThreeAndAreChanged() {
        BrowserClient ana = signedIn("ana");
        String statuses = "/api/workspaces/" + create(ana, "Acme") + "/statuses";
        assertThat(each(ana.get(statuses), "name")).containsExactly("To do", "In Progress", "Done");
        assertThat(each(ana.get(statuses), "color")).containsExactly("grey", "blue", "green");
        assertThat(each(ana.get(statuses), "category")).containsExactly("todo", "in_progress", "done");

        HttpResponse<String> created = ana.post(statuses,
                CliClient.json("name", "Code review", "color", "purple", "category", "in_progress"));
        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(json(created).get("issueCount").asInt()).isZero();
        String review = statuses + "/" + json(created).get("id").asString();
        assertThat(each(ana.post(review + "/move", CliClient.json("direction", "up")), "name"))
                .containsExactly("To do", "Code review", "In Progress", "Done");
        JsonNode edited = json(ana.patch(review, CliClient.json("color", "teal")));
        assertThat(edited.get("name").asString()).isEqualTo("Code review");
        assertThat(edited.get("color").asString()).isEqualTo("teal");

        refused(ana.post(statuses, CliClient.json("name", "DONE", "color", "red", "category", "todo")), 409,
                "status.name_taken");
        refused(ana.post(statuses, CliClient.json("name", "A", "color", "magenta", "category", "todo")), 400,
                "status.invalid_color");
        refused(ana.post(statuses, CliClient.json("name", "A", "color", "red")), 400, "status.invalid_category");
        refused(ana.post(statuses, CliClient.json("color", "red", "category", "todo")), 400, "status.invalid_name");
        refused(ana.post(review + "/move", CliClient.json("direction", "left")), 400, "status.invalid_direction");

        assertThat(ana.delete(review).statusCode()).isEqualTo(204);
        refused(ana.delete(review), 404, "status.not_found");
        String done = json(ana.get(statuses)).get(2).get("id").asString();
        refused(ana.delete(statuses + "/" + done), 409, "status.last_in_category");
    }

    @Test
    void membersLookAdminsChangeAndOutsidersFindNothing() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String base = "/api/workspaces/" + ws;
        assertThat(ana.post(base + "/projects", CliClient.json("name", "Website", "key", "WEB")).statusCode())
                .isEqualTo(201);
        BrowserClient lena = joined(ana, ws, "member");
        String todo = json(lena.get(base + "/statuses")).get(0).get("id").asString();
        assertThat(each(lena.get(base + "/projects"), "key")).containsExactly("WEB");

        List<HttpResponse<String>> asMember = everyChange(lena, base, todo);
        for (int i = 0; i < asMember.size(); i++) {
            refused(asMember.get(i), 403, i < 4 ? "project.forbidden" : "status.forbidden");
        }
        assertThat(each(ana.get(base + "/projects"), "name")).containsExactly("Website");
        assertThat(each(ana.get(base + "/statuses"), "name")).containsExactly("To do", "In Progress", "Done");

        BrowserClient stranger = signedIn("stranger");
        for (String id : List.of(ws, UUID.randomUUID().toString())) {
            String theirs = "/api/workspaces/" + id;
            refused(stranger.get(theirs + "/projects"), 404, "workspace.not_found");
            refused(stranger.get(theirs + "/statuses"), 404, "workspace.not_found");
            everyChange(stranger, theirs, todo).forEach(a -> refused(a, 404, "workspace.not_found"));
        }

        assertThat(ana.patch(base + "/members/" + idOf(lena), CliClient.json("role", "admin")).statusCode()).isEqualTo(200);
        assertThat(lena.post(base + "/projects/WEB/archive").statusCode()).isEqualTo(200);
        assertThat(lena.post(base + "/statuses", CliClient.json("name", "Ideas", "color", "pink", "category", "todo"))
                .statusCode()).isEqualTo(201);
    }

    @Test
    void whatBelongsToAnotherWorkspaceIsNotFound() {
        BrowserClient ana = signedIn("ana");
        String acme = "/api/workspaces/" + create(ana, "Acme");
        String studio = "/api/workspaces/" + create(ana, "Studio");
        assertThat(ana.post(studio + "/projects", CliClient.json("name", "Website", "key", "WEB")).statusCode())
                .isEqualTo(201);
        String theirs = json(ana.get(studio + "/statuses")).get(0).get("id").asString();
        refused(ana.patch(acme + "/projects/WEB", CliClient.json("name", "x")), 404, "project.not_found");
        refused(ana.post(acme + "/projects/WEB/archive"), 404, "project.not_found");
        refused(ana.patch(acme + "/statuses/" + theirs, CliClient.json("name", "x")), 404, "status.not_found");
        refused(ana.delete(acme + "/statuses/" + theirs), 404, "status.not_found");
    }
}
