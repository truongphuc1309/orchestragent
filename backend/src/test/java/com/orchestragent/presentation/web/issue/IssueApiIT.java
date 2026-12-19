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

/** The browser API of projects, statuses and issues: answers, refusals and who may call what. */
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

    private static JsonNode created(HttpResponse<String> response) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return json(response);
    }

    private static JsonNode ok(HttpResponse<String> response) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return json(response);
    }

    private static List<String> keys(HttpResponse<String> list) {
        return StreamSupport.stream(ok(list).get("issues").spliterator(), false).map(n -> n.get("key").asString())
                .toList();
    }

    /** A new workspace of this person with the project WEB; returns its address in the API. */
    private static String withProject(BrowserClient b) {
        String base = "/api/workspaces/" + create(b, "Acme");
        created(b.post(base + "/projects", CliClient.json("name", "Website", "key", "WEB")));
        return base;
    }

    @Test
    void issuesAreCreatedReadChangedAndDeleted() {
        BrowserClient ana = signedIn("ana");
        String base = withProject(ana);
        String issues = base + "/issues";
        BrowserClient minh = joined(ana, base.substring("/api/workspaces/".length()), "member");
        String minhId = idOf(minh);

        JsonNode first = created(ana.post(issues, CliClient.json("project", "web", "title", " Document pagination ")));
        assertThat(first.get("key").asString()).isEqualTo("WEB-1");
        assertThat(first.get("title").asString()).isEqualTo("Document pagination");
        assertThat(first.get("project").get("name").asString()).isEqualTo("Website");
        assertThat(first.get("project").get("archived").asBoolean()).isFalse();
        assertThat(first.get("status").get("name").asString()).isEqualTo("To do");
        assertThat(first.get("status").get("category").asString()).isEqualTo("todo");
        assertThat(first.get("priority").asString()).isEqualTo("none");
        assertThat(first.get("assignee").isNull()).isTrue();
        assertThat(first.get("creator").get("id").asString()).isEqualTo(idOf(ana));
        assertThat(first.get("creator").get("type").asString()).isEqualTo("person");

        String done = json(ana.get(base + "/statuses")).get(2).get("id").asString();
        JsonNode second = created(ana.post(issues, CliClient.json("project", "WEB", "title", "Second", "description",
                "**Why**", "statusId", done, "priority", "high", "assigneeId", minhId)));
        assertThat(second.get("assignee").get("id").asString()).isEqualTo(minhId);
        assertThat(second.get("assignee").get("name").asString())
                .isEqualTo(json(minh.get("/api/me")).get("displayName").asString());
        assertThat(second.get("status").get("id").asString()).isEqualTo(done);

        JsonNode page = ok(minh.get(issues + "/web-2"));
        assertThat(page.get("issue")).isEqualTo(second);
        assertThat(page.get("description").asString()).isEqualTo("**Why**");
        assertThat(page.get("events")).isEmpty();

        assertThat(ok(minh.patch(issues + "/WEB-2", CliClient.json("title", "Better"))).get("title").asString())
                .isEqualTo("Better");
        String todo = first.get("status").get("id").asString();
        assertThat(ok(minh.patch(issues + "/WEB-2", CliClient.json("statusId", todo))).get("priority").asString())
                .isEqualTo("high");
        JsonNode changed = ok(minh.get(issues + "/WEB-2"));
        assertThat(changed.get("description").asString()).isEqualTo("**Why**");
        JsonNode event = changed.get("events").get(0);
        assertThat(changed.get("events")).hasSize(1);
        assertThat(event.get("kind").asString()).isEqualTo("status");
        assertThat(event.get("source").asString()).isEqualTo("web");
        assertThat(event.get("actor").get("id").asString()).isEqualTo(minhId);
        assertThat(event.get("statusFrom").asString()).isEqualTo("Done");
        assertThat(event.get("statusTo").asString()).isEqualTo("To do");

        refused(minh.delete(issues + "/WEB-2"), 403, "issue.forbidden");
        assertThat(ana.delete(issues + "/WEB-2").statusCode()).isEqualTo(204);
        refused(ana.get(issues + "/WEB-2"), 404, "issue.not_found");
        assertThat(json(ana.get(base + "/projects")).get(0).get("issueCount").asInt()).isEqualTo(1);
    }

    @Test
    void aMissingAssigneeStaysANullOneIsRemovedAndAnIdAssigns() {
        BrowserClient ana = signedIn("ana");
        String issues = withProject(ana) + "/issues";
        String me = idOf(ana);
        created(ana.post(issues, CliClient.json("project", "WEB", "title", "Work")));
        String issue = issues + "/WEB-1";
        assertThat(ok(ana.patch(issue, CliClient.json("assigneeId", me))).get("assignee").get("id").asString())
                .isEqualTo(me);
        assertThat(ok(ana.patch(issue, CliClient.json("priority", "low"))).get("assignee").get("id").asString())
                .isEqualTo(me);
        assertThat(ok(ana.patch(issue, "{}")).get("assignee").get("id").asString()).isEqualTo(me);
        assertThat(ok(ana.patch(issue, "{\"assigneeId\": null}")).get("assignee").isNull()).isTrue();
        for (String bad : List.of("\"somebody\"", "7", "{}", "[]")) {
            refused(ana.patch(issue, "{\"assigneeId\": " + bad + "}"), 400, "issue.invalid_assignee");
        }
        JsonNode events = ok(ana.get(issue)).get("events");
        assertThat(events).hasSize(2);
        assertThat(events.get(0).get("assigneeFrom").isNull()).isTrue();
        assertThat(events.get(0).get("assigneeTo").get("id").asString()).isEqualTo(me);
        assertThat(events.get(1).get("assigneeTo").isNull()).isTrue();
    }

    @Test
    void listsAreFilteredByAddress() {
        BrowserClient ana = signedIn("ana");
        String base = withProject(ana);
        String issues = base + "/issues";
        BrowserClient minh = joined(ana, base.substring("/api/workspaces/".length()), "member");
        created(ana.post(base + "/projects", CliClient.json("name", "Legacy", "key", "LEG")));
        created(ana.post(issues, CliClient.json("project", "WEB", "title", "One", "priority", "high")));
        created(ana.post(issues, CliClient.json("project", "LEG", "title", "Two", "priority", "low", "assigneeId",
                idOf(minh))));
        created(minh.post(issues, CliClient.json("project", "WEB", "title", "Three")));
        assertThat(keys(ana.get(issues))).containsExactly("WEB-2", "LEG-1", "WEB-1");
        assertThat(ok(ana.get(issues)).get("more").asBoolean()).isFalse();
        assertThat(keys(ana.get(issues + "?mine=true"))).containsExactly("LEG-1", "WEB-1");
        assertThat(keys(minh.get(issues + "?mine=true"))).containsExactly("WEB-2", "LEG-1");
        assertThat(keys(ana.get(issues + "?priority=high&priority=low"))).containsExactly("LEG-1", "WEB-1");
        assertThat(keys(ana.get(issues + "?assignee=none"))).containsExactly("WEB-2", "WEB-1");
        assertThat(keys(ana.get(issues + "?assignee=none&assignee=" + idOf(minh) + "&project=leg")))
                .containsExactly("LEG-1");
        assertThat(keys(ana.get(issues + "?project=LEG&project=WEB"))).hasSize(3);
        assertThat(keys(ana.get(issues + "?status=" + UUID.randomUUID()))).isEmpty();
        refused(ana.get(issues + "?priority=soon"), 400, "issue.invalid_priority");
        refused(ana.get(issues + "?assignee=somebody"), 400, "issue.invalid_assignee");
        refused(ana.get(issues + "?project=NOPE"), 404, "project.not_found");
    }

    @Test
    void whatAnIssueMayNotBeIsRefused() {
        BrowserClient ana = signedIn("ana");
        String base = withProject(ana);
        String issues = base + "/issues";
        refused(ana.post(issues, CliClient.json("project", "WEB")), 400, "issue.invalid_title");
        refused(ana.post(issues, CliClient.json("project", "WEB", "title", "x".repeat(201))), 400, "issue.invalid_title");
        refused(ana.post(issues, CliClient.json("project", "WEB", "title", "x", "description", "x".repeat(20_001))),
                400, "issue.invalid_description");
        refused(ana.post(issues, CliClient.json("project", "WEB", "title", "x", "priority", "soon")), 400,
                "issue.invalid_priority");
        refused(ana.post(issues, CliClient.json("title", "x")), 404, "project.not_found");
        String someone = UUID.randomUUID().toString();
        refused(ana.post(issues, CliClient.json("project", "WEB", "title", "x", "assigneeId", someone)), 404,
                "member.not_found");
        refused(ana.post(issues, CliClient.json("project", "WEB", "title", "x", "statusId", someone)), 404,
                "status.not_found");
        assertThat(keys(ana.get(issues))).isEmpty();

        created(ana.post(issues, CliClient.json("project", "WEB", "title", "Work")));
        assertThat(ana.post(base + "/projects/WEB/archive").statusCode()).isEqualTo(200);
        refused(ana.post(issues, CliClient.json("project", "WEB", "title", "Late")), 409, "project.archived");
        refused(ana.patch(issues + "/WEB-1", CliClient.json("title", "Late")), 409, "project.archived");
        refused(ana.delete(issues + "/WEB-1"), 409, "project.archived");
        assertThat(keys(ana.get(issues))).isEmpty();
        assertThat(ok(ana.get(issues + "/WEB-1")).get("issue").get("project").get("archived").asBoolean()).isTrue();
    }

    @Test
    void aStatusWithIssuesIsDeletedWhenTheyHaveSomewhereToGo() {
        BrowserClient ana = signedIn("ana");
        String base = withProject(ana);
        String review = created(ana.post(base + "/statuses",
                CliClient.json("name", "Code review", "color", "purple", "category", "in_progress"))).get("id").asString();
        created(ana.post(base + "/issues", CliClient.json("project", "WEB", "title", "Work", "statusId", review)));
        JsonNode statuses = json(ana.get(base + "/statuses"));
        assertThat(statuses.get(2).get("issueCount").asInt()).isEqualTo(1);
        assertThat(ok(ana.patch(base + "/statuses/" + review, CliClient.json("color", "teal"))).get("issueCount").asInt())
                .isEqualTo(1);
        String done = statuses.get(3).get("id").asString();
        refused(ana.delete(base + "/statuses/" + review), 409, "status.in_use");
        refused(ana.delete(base + "/statuses/" + review + "?moveIssuesTo=" + UUID.randomUUID()), 404, "status.not_found");
        assertThat(ana.delete(base + "/statuses/" + review + "?moveIssuesTo=" + done).statusCode()).isEqualTo(204);
        JsonNode page = ok(ana.get(base + "/issues/WEB-1"));
        assertThat(page.get("issue").get("status").get("name").asString()).isEqualTo("Done");
        assertThat(page.get("events").get(0).get("statusFrom").asString()).isEqualTo("Code review");
    }

    @Test
    void somebodyWhoLeftIsStillNamed() {
        BrowserClient ana = signedIn("ana");
        String base = withProject(ana);
        BrowserClient lena = joined(ana, base.substring("/api/workspaces/".length()), "member");
        String lenaId = idOf(lena);
        created(lena.post(base + "/issues", CliClient.json("project", "WEB", "title", "Work", "assigneeId", lenaId)));
        assertThat(ana.delete(base + "/members/" + lenaId).statusCode()).isEqualTo(204);
        JsonNode issue = ok(ana.patch(base + "/issues/WEB-1", CliClient.json("title", "Still hers")));
        String name = json(lena.get("/api/me")).get("displayName").asString();
        assertThat(issue.get("creator").get("name").asString()).isEqualTo(name).isNotBlank();
        assertThat(issue.get("assignee").get("id").asString()).isEqualTo(lenaId);
        refused(lena.get(base + "/issues/WEB-1"), 404, "workspace.not_found");
    }

    @Test
    void issuesOfAnotherWorkspaceAreNotFound() {
        BrowserClient ana = signedIn("ana");
        String acme = withProject(ana);
        String studio = withProject(ana);
        created(ana.post(studio + "/issues", CliClient.json("project", "WEB", "title", "Secret")));
        refused(ana.get(acme + "/issues/WEB-1"), 404, "issue.not_found");
        refused(ana.get(acme + "/issues/nonsense"), 404, "issue.not_found");
        BrowserClient stranger = signedIn("stranger");
        for (HttpResponse<String> answer : List.of(stranger.get(studio + "/issues"), stranger.get(studio + "/issues/WEB-1"),
                stranger.post(studio + "/issues", CliClient.json("project", "WEB", "title", "Mine")),
                stranger.patch(studio + "/issues/WEB-1", CliClient.json("title", "Mine")),
                stranger.delete(studio + "/issues/WEB-1"))) {
            refused(answer, 404, "workspace.not_found");
        }
        assertThat(browser().get(studio + "/issues").statusCode()).isEqualTo(401);
        assertThat(ok(ana.get(studio + "/issues/WEB-1")).get("issue").get("title").asString()).isEqualTo("Secret");
    }
}
