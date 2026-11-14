package com.orchestragent.issue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.orchestragent.testsupport.IntegrationTest;
import jakarta.servlet.http.Cookie;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** The statuses of a workspace over HTTP: who may change them, the rules they keep, and how issues show them. */
class StatusApiTest extends IntegrationTest {

    private Cookie owner;
    private Cookie admin;
    private Cookie member;
    private Cookie outsider;
    private String workspaceId;
    private String base;

    @BeforeEach
    void setUp() throws Exception {
        String adminEmail = uniqueEmail();
        String memberEmail = uniqueEmail();
        owner = login(uniqueEmail());
        admin = login(adminEmail);
        member = login(memberEmail);
        outsider = login(uniqueEmail());

        workspaceId = JsonPath.read(
                mvc.perform(json(post("/api/workspaces"), "{\"name\":\"Statuses " + UUID.randomUUID().toString().substring(0, 8) + "\"}")
                                .cookie(owner).with(xsrf()))
                        .andExpect(status().isCreated())
                        .andReturn().getResponse().getContentAsString(),
                "$.id");
        join(admin, adminEmail, "admin");
        join(member, memberEmail, "member");
        base = "/api/workspaces/" + workspaceId + "/statuses";
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private void join(Cookie person, String email, String role) throws Exception {
        String invitation = mvc.perform(json(post("/api/workspaces/" + workspaceId + "/invitations"),
                        "{\"email\":\"" + email + "\",\"role\":\"" + role + "\"}").cookie(owner).with(xsrf()))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        mvc.perform(post("/api/invitations/" + JsonPath.read(invitation, "$.id") + "/accept").cookie(person).with(xsrf()))
                .andExpect(status().isOk());
    }

    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder builder, Cookie cookie) throws Exception {
        return builder.cookie(cookie).with(xsrf());
    }

    private String list(Cookie by) throws Exception {
        return mvc.perform(get(base).cookie(by)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private List<String> names() throws Exception {
        return JsonPath.read(list(member), "$[*].name");
    }

    private String idOf(String name) throws Exception {
        return JsonPath.<List<String>>read(list(member), "$[?(@.name=='" + name + "')].id").getFirst();
    }

    private String create(Cookie by, String name, String color, String category) throws Exception {
        String body = mvc.perform(as(json(post(base),
                        "{\"name\":\"" + name + "\",\"color\":\"" + color + "\",\"category\":\"" + category + "\"}"), by))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private String issueIn(Cookie by, String title, String statusId) throws Exception {
        String body = mvc.perform(as(json(post("/api/workspaces/" + workspaceId + "/issues"),
                        "{\"projectId\":\"" + projectIn(workspaceId, owner) + "\",\"title\":\"" + title
                                + "\",\"statusId\":\"" + statusId + "\"}"), by))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private String issue(String issueId) throws Exception {
        return mvc.perform(get("/api/workspaces/" + workspaceId + "/issues/" + issueId).cookie(member))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    // ---- reading -----------------------------------------------------------------------------------------

    @Test
    void aNewWorkspaceHasToDoInProgressAndDone() throws Exception {
        mvc.perform(get(base).cookie(member))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].name").value("To do"))
                .andExpect(jsonPath("$[0].color").value("gray"))
                .andExpect(jsonPath("$[0].category").value("todo"))
                .andExpect(jsonPath("$[0].position").value(1))
                .andExpect(jsonPath("$[0].issueCount").value(0))
                .andExpect(jsonPath("$[1].name").value("In Progress"))
                .andExpect(jsonPath("$[1].color").value("blue"))
                .andExpect(jsonPath("$[1].category").value("in_progress"))
                .andExpect(jsonPath("$[2].name").value("Done"))
                .andExpect(jsonPath("$[2].color").value("green"))
                .andExpect(jsonPath("$[2].category").value("done"));
    }

    @Test
    void askingTwiceDoesNotAddTheStartingStatusesAgain() throws Exception {
        list(member);
        list(owner);

        assertThat(names()).containsExactly("To do", "In Progress", "Done");
    }

    @Test
    void twoRequestsCreatingTheStartingStatusesAtOnceLeaveOneOfEach() throws Exception {
        var pool = java.util.concurrent.Executors.newFixedThreadPool(4);
        try {
            List<java.util.concurrent.Future<Integer>> calls = new java.util.ArrayList<>();
            for (int i = 0; i < 4; i++) {
                calls.add(pool.submit(() -> mvc.perform(get(base).cookie(member)).andReturn().getResponse().getStatus()));
            }
            for (var call : calls) {
                assertThat(call.get()).isEqualTo(200);
            }
        } finally {
            pool.shutdownNow();
        }

        assertThat(names()).containsExactly("To do", "In Progress", "Done");
    }

    @Test
    void anOutsiderCannotSeeTheStatusesAndAnonymousIsRefused() throws Exception {
        mvc.perform(get(base).cookie(outsider)).andExpect(status().isNotFound());
        mvc.perform(get(base)).andExpect(status().isUnauthorized());
    }

    // ---- who may change them -----------------------------------------------------------------------------

    @Test
    void adminsAndOwnersAddEditReorderAndDeleteMembersCannot() throws Exception {
        String todo = idOf("To do");
        String body = "{\"name\":\"QA\",\"color\":\"teal\",\"category\":\"in_progress\"}";

        mvc.perform(as(json(post(base), body), member)).andExpect(status().isForbidden());
        mvc.perform(as(json(patch(base + "/" + todo), "{\"name\":\"Backlog\"}"), member)).andExpect(status().isForbidden());
        mvc.perform(as(delete(base + "/" + todo), member)).andExpect(status().isForbidden());
        mvc.perform(as(json(put(base + "/order"), "{\"ids\":[\"" + todo + "\"]}"), member)).andExpect(status().isForbidden());
        assertThat(names()).containsExactly("To do", "In Progress", "Done");

        mvc.perform(as(json(post(base), body), admin)).andExpect(status().isCreated());
        mvc.perform(as(json(patch(base + "/" + todo), "{\"name\":\"Backlog\"}"), owner)).andExpect(status().isOk());
        assertThat(names()).containsExactly("Backlog", "In Progress", "Done", "QA");
    }

    @Test
    void outsidersAndAnonymousVisitorsCannotChangeAnything() throws Exception {
        String todo = idOf("To do");

        mvc.perform(as(json(post(base), "{\"name\":\"QA\",\"color\":\"teal\",\"category\":\"todo\"}"), outsider))
                .andExpect(status().isNotFound());
        mvc.perform(as(json(patch(base + "/" + todo), "{\"name\":\"X\"}"), outsider)).andExpect(status().isNotFound());
        mvc.perform(as(delete(base + "/" + todo), outsider)).andExpect(status().isNotFound());
        mvc.perform(json(post(base), "{\"name\":\"QA\",\"color\":\"teal\",\"category\":\"todo\"}").with(xsrf()))
                .andExpect(status().isUnauthorized());
        assertThat(names()).containsExactly("To do", "In Progress", "Done");
    }

    @Test
    void writesWithoutACsrfTokenAreRefused() throws Exception {
        mvc.perform(json(post(base), "{\"name\":\"QA\",\"color\":\"teal\",\"category\":\"todo\"}").cookie(owner))
                .andExpect(status().isForbidden());
    }

    // ---- creating and editing ----------------------------------------------------------------------------

    @Test
    void creatingReturnsTheNewStatusAtTheEndOfTheBoard() throws Exception {
        mvc.perform(as(json(post(base), "{\"name\":\"  Code review  \",\"color\":\"purple\",\"category\":\"in_progress\"}"), admin))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Code review"))
                .andExpect(jsonPath("$.color").value("purple"))
                .andExpect(jsonPath("$.category").value("in_progress"))
                .andExpect(jsonPath("$.position").value(4))
                .andExpect(jsonPath("$.issueCount").value(0));
    }

    @Test
    void validatesTheInput() throws Exception {
        for (String body : List.of(
                "{}",
                "{\"name\":\"   \",\"color\":\"red\",\"category\":\"todo\"}",
                "{\"name\":\"" + "x".repeat(31) + "\",\"color\":\"red\",\"category\":\"todo\"}",
                "{\"name\":\"two\\nlines\",\"color\":\"red\",\"category\":\"todo\"}",
                "{\"name\":\"ok\",\"color\":\"#ff0000\",\"category\":\"todo\"}",
                "{\"name\":\"ok\",\"color\":\"red\",\"category\":\"blocked\"}",
                "{\"name\":\"ok\",\"color\":\"red\"}",
                "{\"name\":\"ok\",\"category\":\"todo\"}")) {
            mvc.perform(as(json(post(base), body), owner)).andExpect(status().isBadRequest());
        }
        mvc.perform(as(json(post(base), "{\"name\":\"ok\",\"color\":\"mauve\",\"category\":\"todo\"}"), owner))
                .andExpect(jsonPath("$.code").value("status.invalid_color"));
        mvc.perform(as(json(post(base), "{\"name\":\"ok\",\"color\":\"red\",\"category\":\"nope\"}"), owner))
                .andExpect(jsonPath("$.code").value("status.invalid_category"));
        assertThat(names()).hasSize(3);
    }

    @Test
    void namesAreUniqueIgnoringCase() throws Exception {
        for (String taken : new String[] {"To do", "to DO", "  done "}) {
            mvc.perform(as(json(post(base), "{\"name\":\"" + taken + "\",\"color\":\"red\",\"category\":\"todo\"}"), owner))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("status.name_taken"));
        }
        mvc.perform(as(json(patch(base + "/" + idOf("To do")), "{\"name\":\"DONE\"}"), owner))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("status.name_taken"));
        mvc.perform(as(json(patch(base + "/" + idOf("To do")), "{\"name\":\"TO DO\"}"), owner)).andExpect(status().isOk());
    }

    @Test
    void aWorkspaceHasAtMostTwentyStatuses() throws Exception {
        for (int i = 4; i <= 20; i++) {
            create(owner, "Status " + i, "gray", "in_progress");
        }

        mvc.perform(as(json(post(base), "{\"name\":\"Too many\",\"color\":\"red\",\"category\":\"todo\"}"), owner))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("status.limit_reached"));
    }

    @Test
    void patchChangesOnlyWhatItNames() throws Exception {
        String review = create(owner, "Review", "purple", "in_progress");

        mvc.perform(as(json(patch(base + "/" + review), "{\"color\":\"red\"}"), owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Review"))
                .andExpect(jsonPath("$.color").value("red"))
                .andExpect(jsonPath("$.category").value("in_progress"));
        mvc.perform(as(json(patch(base + "/" + review), "{\"name\":\"Ready\",\"category\":\"todo\"}"), owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Ready"))
                .andExpect(jsonPath("$.color").value("red"))
                .andExpect(jsonPath("$.category").value("todo"));
    }

    @Test
    void theOnlyStatusOfACategoryCannotLeaveIt() throws Exception {
        mvc.perform(as(json(patch(base + "/" + idOf("Done")), "{\"category\":\"todo\"}"), owner))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("status.last_in_category"));
    }

    @Test
    void aStatusOfAnotherWorkspaceIsNotFound() throws Exception {
        String otherWorkspace = JsonPath.read(
                mvc.perform(json(post("/api/workspaces"), "{\"name\":\"Other " + UUID.randomUUID().toString().substring(0, 8) + "\"}")
                                .cookie(outsider).with(xsrf()))
                        .andReturn().getResponse().getContentAsString(),
                "$.id");
        String foreign = JsonPath.read(
                mvc.perform(get("/api/workspaces/" + otherWorkspace + "/statuses").cookie(outsider))
                        .andReturn().getResponse().getContentAsString(),
                "$[0].id");

        mvc.perform(as(json(patch(base + "/" + foreign), "{\"name\":\"Hijacked\"}"), owner)).andExpect(status().isNotFound());
        mvc.perform(as(delete(base + "/" + foreign), owner)).andExpect(status().isNotFound());
        mvc.perform(as(json(post("/api/workspaces/" + workspaceId + "/issues"),
                        "{\"projectId\":\"" + projectIn(workspaceId, owner) + "\",\"title\":\"x\",\"statusId\":\"" + foreign + "\"}"), owner))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("issue.invalid_status"));
    }

    // ---- deleting ----------------------------------------------------------------------------------------

    @Test
    void aStatusWithoutIssuesIsDeleted() throws Exception {
        String review = create(owner, "Review", "purple", "in_progress");

        mvc.perform(as(delete(base + "/" + review), admin)).andExpect(status().isNoContent());

        assertThat(names()).containsExactly("To do", "In Progress", "Done");
        mvc.perform(get(base).cookie(member)).andExpect(jsonPath("$[2].position").value(3));
    }

    @Test
    void aStatusWithIssuesNeedsAPlaceToSendThemAndTheyKeepTheirOrder() throws Exception {
        String review = create(owner, "Review", "purple", "in_progress");
        String inProgress = idOf("In Progress");
        String waiting = issueIn(member, "Waiting", inProgress);
        String first = issueIn(member, "First", review);
        String second = issueIn(member, "Second", review);
        mvc.perform(get(base).cookie(member)).andExpect(jsonPath("$[3].issueCount").value(2));

        mvc.perform(as(delete(base + "/" + review), owner))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("status.in_use"));
        mvc.perform(as(delete(base + "/" + review + "?moveTo=" + review), owner))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("status.invalid_move_target"));
        mvc.perform(as(delete(base + "/" + review + "?moveTo=" + UUID.randomUUID()), owner))
                .andExpect(status().isBadRequest());
        assertThat(names()).contains("Review");

        mvc.perform(as(delete(base + "/" + review + "?moveTo=" + inProgress), owner)).andExpect(status().isNoContent());

        assertThat(names()).doesNotContain("Review");
        List<String> titles = JsonPath.read(
                mvc.perform(get("/api/workspaces/" + workspaceId + "/issues?status=" + inProgress).cookie(member))
                        .andReturn().getResponse().getContentAsString(),
                "$.items[*].title");
        List<Double> positions = JsonPath.read(
                mvc.perform(get("/api/workspaces/" + workspaceId + "/issues?status=" + inProgress).cookie(member))
                        .andReturn().getResponse().getContentAsString(),
                "$.items[*].position");
        double waitingPosition = positions.get(titles.indexOf("Waiting"));
        double firstPosition = positions.get(titles.indexOf("First"));
        double secondPosition = positions.get(titles.indexOf("Second"));
        assertThat(waitingPosition).isLessThan(firstPosition);
        assertThat(firstPosition).isLessThan(secondPosition);
        assertThat(JsonPath.<String>read(issue(first), "$.status.id")).isEqualTo(inProgress);
        assertThat(JsonPath.<String>read(issue(second), "$.status.name")).isEqualTo("In Progress");
        assertThat(JsonPath.<String>read(issue(waiting), "$.status.id")).isEqualTo(inProgress);
    }

    @Test
    void theLastStatusOfACategoryCannotBeDeleted() throws Exception {
        for (String name : new String[] {"To do", "In Progress", "Done"}) {
            mvc.perform(as(delete(base + "/" + idOf(name)), owner))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("status.last_in_category"));
        }
        assertThat(names()).hasSize(3);
    }

    // ---- reordering --------------------------------------------------------------------------------------

    @Test
    void reorderingChangesTheBoardOrder() throws Exception {
        String todo = idOf("To do");
        String inProgress = idOf("In Progress");
        String done = idOf("Done");
        String review = create(owner, "Review", "purple", "in_progress");

        mvc.perform(as(json(put(base + "/order"),
                        "{\"ids\":[\"" + review + "\",\"" + todo + "\",\"" + inProgress + "\",\"" + done + "\"]}"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Review"))
                .andExpect(jsonPath("$[0].position").value(1))
                .andExpect(jsonPath("$[3].name").value("Done"));

        assertThat(names()).containsExactly("Review", "To do", "In Progress", "Done");
    }

    @Test
    void anOrderThatDoesNotListEveryStatusOnceIsRefused() throws Exception {
        String todo = idOf("To do");
        String inProgress = idOf("In Progress");

        mvc.perform(as(json(put(base + "/order"), "{\"ids\":[\"" + todo + "\",\"" + inProgress + "\"]}"), owner))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("status.invalid_order"));
        mvc.perform(as(json(put(base + "/order"), "{}"), owner)).andExpect(status().isBadRequest());
        assertThat(names()).containsExactly("To do", "In Progress", "Done");
    }

    // ---- issues show their status ------------------------------------------------------------------------

    @Test
    void anIssueCarriesItsStatusAndShowsLaterEdits() throws Exception {
        String review = create(owner, "Review", "purple", "in_progress");
        String issue = issueIn(member, "Watch me", review);
        assertThat(issue(issue))
                .satisfies(body -> {
                    assertThat(JsonPath.<String>read(body, "$.status.id")).isEqualTo(review);
                    assertThat(JsonPath.<String>read(body, "$.status.name")).isEqualTo("Review");
                    assertThat(JsonPath.<String>read(body, "$.status.color")).isEqualTo("purple");
                    assertThat(JsonPath.<String>read(body, "$.status.category")).isEqualTo("in_progress");
                    assertThat(JsonPath.<Object>read(body, "$.attention")).isNull();
                });

        mvc.perform(as(json(patch(base + "/" + review), "{\"name\":\"Ready\",\"color\":\"orange\"}"), owner))
                .andExpect(status().isOk());

        mvc.perform(get("/api/workspaces/" + workspaceId + "/issues/" + issue).cookie(member))
                .andExpect(jsonPath("$.status.name").value("Ready"))
                .andExpect(jsonPath("$.status.color").value("orange"));
        mvc.perform(get("/api/workspaces/" + workspaceId + "/issues").cookie(member))
                .andExpect(jsonPath("$.items[0].status.name").value("Ready"));
    }
}
