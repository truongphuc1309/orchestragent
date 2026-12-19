package com.orchestragent.presentation.web.workspace;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Pictures;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The browser API of workspaces, members and invitations: answers, refusals and who may call what. */
class WorkspaceApiIT extends IntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static JsonNode json(HttpResponse<String> response) {
        return JSON.readTree(response.body());
    }

    private static void refused(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(json(response).get("code").asString()).isEqualTo(code);
    }

    private static String key() {
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + ThreadLocalRandom.current().nextInt(26)));
        }
        return key.toString();
    }

    private static String create(BrowserClient b, String name) {
        HttpResponse<String> created = b.post("/api/workspaces",
                "{\"name\": \"" + name + "\", \"key\": \"" + key().toLowerCase() + "\"}");
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json(created).get("id").asString();
    }

    private static String idOf(BrowserClient b) {
        return json(b.get("/api/me")).get("id").asString();
    }

    private static String emailOf(BrowserClient b) {
        return json(b.get("/api/me")).get("email").asString();
    }

    /** A second person joins the workspace as a member through a real invitation. */
    private BrowserClient joined(BrowserClient owner, String ws, String role) {
        BrowserClient person = signedIn("member");
        HttpResponse<String> invited = owner.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"" + emailOf(person) + "\", \"role\": \"" + role + "\"}]}");
        assertThat(invited.statusCode()).as(invited.body()).isEqualTo(201);
        String invitation = json(invited).get(0).get("id").asString();
        assertThat(person.post("/api/invitations/" + invitation + "/accept").statusCode()).isEqualTo(200);
        return person;
    }

    @Test
    void aCreatedWorkspaceIsListedWithTheCallersRoleAndItsKeyInUpperCase() {
        BrowserClient ana = signedIn("ana");
        String key = key();
        HttpResponse<String> created = ana.post("/api/workspaces",
                "{\"name\": \" Acme \", \"key\": \"" + key.toLowerCase() + "\"}");
        assertThat(created.statusCode()).isEqualTo(201);
        JsonNode body = json(created);
        assertThat(body.get("name").asString()).isEqualTo("Acme");
        assertThat(body.get("key").asString()).isEqualTo(key);
        assertThat(body.get("role").asString()).isEqualTo("owner");
        assertThat(body.get("avatarUrl").isNull()).isTrue();

        JsonNode mine = json(ana.get("/api/workspaces"));
        assertThat(mine).hasSize(1);
        assertThat(mine.get(0).get("id").asString()).isEqualTo(body.get("id").asString());
    }

    @Test
    void creatingRefusesATakenKeyAndWrongValues() {
        BrowserClient ana = signedIn("ana");
        String taken = key();
        assertThat(ana.post("/api/workspaces", "{\"name\": \"A\", \"key\": \"" + taken + "\"}").statusCode())
                .isEqualTo(201);
        refused(signedIn("bob").post("/api/workspaces", "{\"name\": \"B\", \"key\": \"" + taken.toLowerCase() + "\"}"),
                409, "workspace.key_taken");
        refused(ana.post("/api/workspaces", "{\"name\": \"B\", \"key\": \"ACME1\"}"), 400, "workspace.invalid_key");
        refused(ana.post("/api/workspaces", "{\"name\": \"B\", \"key\": \"A\"}"), 400, "workspace.invalid_key");
        refused(ana.post("/api/workspaces", "{\"name\": \" \", \"key\": \"" + key() + "\"}"), 400,
                "workspace.name_required");
        refused(ana.post("/api/workspaces", "{\"key\": \"" + key() + "\"}"), 400, "workspace.name_required");
    }

    @Test
    void outsidersGetNotFoundOnEveryWorkspaceEndpoint() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String invitation = json(ana.post("/api/workspaces/" + ws + "/invitations",
                "{\"invitations\": [{\"email\": \"sam@acme.dev\", \"role\": \"member\"}]}")).get(0).get("id")
                .asString();
        BrowserClient stranger = signedIn("stranger");
        String unknown = UUID.randomUUID().toString();
        for (String id : List.of(ws, unknown)) {
            String base = "/api/workspaces/" + id;
            List<HttpResponse<String>> answers = new ArrayList<>();
            answers.add(stranger.get(base + "/members"));
            answers.add(stranger.get(base + "/overview"));
            answers.add(stranger.get(base + "/invitations"));
            answers.add(stranger.get(base + "/avatar/" + UUID.randomUUID()));
            answers.add(stranger.patch(base, "{\"name\": \"Mine\"}"));
            answers.add(stranger.post(base + "/opened"));
            answers.add(stranger.post(base + "/leave"));
            answers.add(stranger.post(base + "/invitations", "{\"invitations\": [{\"email\": \"x@y.dev\", \"role\": \"member\"}]}"));
            answers.add(stranger.post(base + "/invitations/" + invitation + "/resend"));
            answers.add(stranger.delete(base + "/invitations/" + invitation));
            answers.add(stranger.patch(base + "/members/" + idOf(ana), "{\"role\": \"member\"}"));
            answers.add(stranger.delete(base + "/members/" + idOf(ana)));
            answers.add(stranger.putFile(base + "/avatar", "a.png", "image/png", Pictures.png("1")));
            answers.add(stranger.delete(base + "/avatar"));
            for (HttpResponse<String> answer : answers) {
                refused(answer, 404, "workspace.not_found");
            }
        }
        assertThat(json(ana.get("/api/workspaces/" + ws + "/members"))).hasSize(1);
    }

    @Test
    void membersReadAndOnlyOwnersAndAdminsChange() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        BrowserClient lena = joined(ana, ws, "member");
        String base = "/api/workspaces/" + ws;

        JsonNode list = json(lena.get(base + "/members"));
        assertThat(list).hasSize(2);
        assertThat(list.get(0).get("role").asString()).isEqualTo("owner");
        assertThat(list.get(0).get("email").asString()).isEqualTo(emailOf(ana));
        assertThat(list.get(1).get("displayName").asString()).isEqualTo("Test User");

        refused(lena.patch(base, "{\"name\": \"Lena's\"}"), 403, "member.forbidden");
        refused(lena.get(base + "/invitations"), 403, "member.forbidden");
        refused(lena.post(base + "/invitations", "{\"invitations\": [{\"email\": \"x@y.dev\", \"role\": \"member\"}]}"),
                403, "member.forbidden");
        refused(lena.patch(base + "/members/" + idOf(ana), "{\"role\": \"member\"}"), 403, "member.forbidden");
        refused(lena.putFile(base + "/avatar", "a.png", "image/png", Pictures.png("1")), 403, "member.forbidden");
        assertThat(json(lena.get(base + "/overview")).get("members").asInt()).isEqualTo(2);

        HttpResponse<String> promoted = ana.patch(base + "/members/" + idOf(lena), "{\"role\": \"admin\"}");
        assertThat(json(promoted).get("role").asString()).isEqualTo("admin");
        assertThat(json(lena.patch(base, "{\"name\": \"Acme Labs\"}")).get("name").asString()).isEqualTo("Acme Labs");
        refused(lena.patch(base + "/members/" + idOf(ana), "{\"role\": \"member\"}"), 403, "member.forbidden");
        refused(ana.patch(base + "/members/" + idOf(lena), "{\"role\": \"boss\"}"), 400, "member.invalid_role");
    }

    @Test
    void theLastOwnerStaysAndOthersLeaveOrAreRemoved() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        BrowserClient lena = joined(ana, ws, "member");
        BrowserClient bob = joined(ana, ws, "member");
        String base = "/api/workspaces/" + ws;

        refused(ana.post(base + "/leave"), 409, "member.last_owner");
        refused(ana.patch(base + "/members/" + idOf(ana), "{\"role\": \"admin\"}"), 409, "member.last_owner");
        refused(ana.delete(base + "/members/" + idOf(ana)), 400, "member.use_leave");

        assertThat(lena.post(base + "/leave").statusCode()).isEqualTo(204);
        refused(lena.get(base + "/members"), 404, "workspace.not_found");
        assertThat(json(lena.get("/api/workspaces"))).isEmpty();

        assertThat(ana.delete(base + "/members/" + idOf(bob)).statusCode()).isEqualTo(204);
        refused(bob.get(base + "/overview"), 404, "workspace.not_found");
        refused(ana.delete(base + "/members/" + idOf(bob)), 404, "member.not_found");
    }

    @Test
    void invitationsAreListedResentAndRevokedWithTheirErrors() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        String base = "/api/workspaces/" + ws;

        HttpResponse<String> invited = ana.post(base + "/invitations",
                "{\"invitations\": [{\"email\": \" Sam@Acme.dev \", \"role\": \"admin\"}]}");
        assertThat(invited.statusCode()).isEqualTo(201);
        JsonNode sam = json(invited).get(0);
        assertThat(sam.get("email").asString()).isEqualTo("sam@acme.dev");
        assertThat(sam.get("role").asString()).isEqualTo("admin");
        assertThat(sam.get("expired").asBoolean()).isFalse();

        refused(ana.post(base + "/invitations", "{\"invitations\": [{\"email\": \"sam@acme.dev\", \"role\": \"member\"}]}"),
                409, "invitation.already_pending");
        refused(ana.post(base + "/invitations", "{\"invitations\": [{\"email\": \"" + emailOf(ana) + "\", \"role\": \"member\"}]}"),
                409, "invitation.already_member");
        refused(ana.post(base + "/invitations", "{\"invitations\": [{\"email\": \"sam@\", \"role\": \"member\"}]}"),
                400, "invitation.invalid_email");
        refused(ana.post(base + "/invitations", "{\"invitations\": [{\"email\": \"o@acme.dev\", \"role\": \"owner\"}]}"),
                403, "member.forbidden");
        refused(ana.post(base + "/invitations", "{}"), 400, "invitation.none");

        assertThat(json(ana.get(base + "/invitations"))).hasSize(1);
        String id = sam.get("id").asString();
        assertThat(ana.post(base + "/invitations/" + id + "/resend").statusCode()).isEqualTo(200);
        assertThat(ana.delete(base + "/invitations/" + id).statusCode()).isEqualTo(204);
        assertThat(json(ana.get(base + "/invitations"))).isEmpty();
        refused(ana.delete(base + "/invitations/" + id), 404, "invitation.not_found");
        assertThat(json(ana.get(base + "/overview")).get("pendingInvitations").asInt()).isZero();
    }

    @Test
    void theWorkspacePictureIsForMembersOnlyAndTheLastOpenedWorkspaceComesFirst() {
        BrowserClient ana = signedIn("ana");
        String acme = create(ana, "Acme");
        String studio = create(ana, "Studio");
        assertThat(json(ana.get("/api/workspaces")).get(0).get("id").asString()).isEqualTo(studio);
        assertThat(ana.post("/api/workspaces/" + acme + "/opened").statusCode()).isEqualTo(204);
        assertThat(json(ana.get("/api/workspaces")).get(0).get("id").asString()).isEqualTo(acme);

        HttpResponse<String> changed = ana.putFile("/api/workspaces/" + acme + "/avatar", "logo.png", "image/png",
                Pictures.png("logo"));
        String url = json(changed).get("avatarUrl").asString();
        HttpResponse<byte[]> picture = ana.getBytes(url);
        assertThat(picture.statusCode()).isEqualTo(200);
        assertThat(picture.headers().firstValue("Content-Type")).contains("image/png");
        assertThat(picture.headers().firstValue("X-Content-Type-Options")).contains("nosniff");
        assertThat(signedIn("stranger").getBytes(url).statusCode()).isEqualTo(404);
        refused(ana.putFile("/api/workspaces/" + acme + "/avatar", "logo.png", "image/png", Pictures.svg()), 400,
                "avatar.unsupported_type");
        assertThat(json(ana.delete("/api/workspaces/" + acme + "/avatar")).get("avatarUrl").isNull()).isTrue();
        assertThat(ana.getBytes(url).statusCode()).isEqualTo(404);
    }

    @Test
    void writesNeedTheCsrfTokenAndMachineTokensCannotUseTheBrowserApi() {
        BrowserClient ana = signedIn("ana");
        String ws = create(ana, "Acme");
        assertThat(ana.postWithoutCsrf("/api/workspaces/" + ws + "/leave").statusCode()).isEqualTo(403);
        String token = connectMachine(ana, UUID.randomUUID(), null).text("accessToken");
        assertThat(cli().get("/api/workspaces", token).status()).isEqualTo(401);
        assertThat(cli().get("/api/workspaces/" + ws + "/members", token).status()).isEqualTo(401);
        assertThat(browser().get("/api/workspaces").statusCode()).isEqualTo(401);
    }
}
