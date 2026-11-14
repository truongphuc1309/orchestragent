package com.orchestragent.agent;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.orchestragent.agent.application.RuntimeService;
import com.orchestragent.agent.application.RuntimeService.ProviderInfo;
import com.orchestragent.testsupport.IntegrationTest;
import jakarta.servlet.http.Cookie;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

/** Effort, permission mode, picture and skills of an agent over HTTP: the rules, who may change what, workspace isolation. */
class AgentOptionsApiTest extends IntegrationTest {

    private static final byte[] PNG = Arrays.copyOf(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'}, 80);
    private static final String REVIEW = "---\\nname: code-review\\ndescription: Reviews a change.\\n---\\nBe kind.\\n";
    private static final String RELEASE = "---\\nname: release\\ndescription: Ships it.\\n---\\nShip.\\n";

    @Autowired
    private RuntimeService runtimeService;

    private Cookie owner;
    private Cookie mia;
    private Cookie max;
    private Cookie outsider;
    private String workspaceId;
    private String miasRuntime;
    private String base;

    @BeforeEach
    void setUp() throws Exception {
        String miaEmail = uniqueEmail();
        String maxEmail = uniqueEmail();
        owner = login(uniqueEmail());
        mia = login(miaEmail);
        max = login(maxEmail);
        outsider = login(uniqueEmail());

        workspaceId = JsonPath.read(
                mvc.perform(json(post("/api/workspaces"), "{\"name\":\"Options " + UUID.randomUUID().toString().substring(0, 8) + "\"}")
                                .cookie(owner).with(xsrf()))
                        .andExpect(status().isCreated())
                        .andReturn().getResponse().getContentAsString(),
                "$.id");
        join(mia, miaEmail);
        join(max, maxEmail);
        base = "/api/workspaces/" + workspaceId + "/agents";
        miasRuntime = runtimeService
                .register(UUID.fromString(userId(mia)), UUID.fromString(workspaceId), "mia-pc", "Mia's PC", List.of(new ProviderInfo("claude", "1.0")))
                .getFirst().id().toString();
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private String userId(Cookie cookie) throws Exception {
        return JsonPath.read(mvc.perform(get("/api/me").cookie(cookie)).andReturn().getResponse().getContentAsString(), "$.id");
    }

    private void join(Cookie person, String email) throws Exception {
        String invitation = mvc.perform(json(post("/api/workspaces/" + workspaceId + "/invitations"),
                        "{\"email\":\"" + email + "\",\"role\":\"member\"}").cookie(owner).with(xsrf()))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        mvc.perform(post("/api/invitations/" + JsonPath.read(invitation, "$.id") + "/accept").cookie(person).with(xsrf()))
                .andExpect(status().isOk());
    }

    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder builder, Cookie cookie) throws Exception {
        return builder.cookie(cookie).with(xsrf());
    }

    private String body(String name, String extra) {
        return "{\"name\":\"" + name + "\",\"instructions\":\"Do the work.\",\"runtimeId\":\"" + miasRuntime + "\"" + extra + "}";
    }

    private String createAgent(String name) throws Exception {
        String response = mvc.perform(as(json(post(base), body(name, "")), mia)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.id");
    }

    private MockMultipartHttpServletRequestBuilder avatarUpload(String agentId, byte[] bytes, Cookie by) throws Exception {
        MockMultipartHttpServletRequestBuilder builder = multipart(HttpMethod.PUT, base + "/" + agentId + "/avatar");
        builder.file(new MockMultipartFile("file", "picture.png", "image/png", bytes));
        return builder.cookie(by).with(xsrf());
    }

    private String skillsOf(String agentId) {
        return base + "/" + agentId + "/skills";
    }

    private String addSkill(String agentId, String text) throws Exception {
        String response = mvc.perform(as(json(post(skillsOf(agentId)), "{\"content\":\"" + text + "\"}"), mia))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.id");
    }

    // ---- effort and permission mode ----------------------------------------------------------------------

    @Test
    void anAgentStartsWithTheDefaults() throws Exception {
        String id = createAgent("Builder");

        mvc.perform(get(base + "/" + id).cookie(max))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.effort").doesNotExist())
                .andExpect(jsonPath("$.permissionMode").doesNotExist())
                .andExpect(jsonPath("$.avatarUrl").doesNotExist())
                .andExpect(jsonPath("$.skillCount").value(0));
    }

    @Test
    void effortAndPermissionModeAreCreatedChangedAndReset() throws Exception {
        String response = mvc.perform(as(json(post(base), body("Builder", ",\"model\":\"claude-opus-5-5\",\"effort\":\"xhigh\",\"permissionMode\":\"acceptEdits\"")), mia))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.model").value("claude-opus-5-5"))
                .andExpect(jsonPath("$.effort").value("xhigh"))
                .andExpect(jsonPath("$.permissionMode").value("acceptEdits"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(response, "$.id");

        mvc.perform(as(json(put(base + "/" + id), body("Builder", ",\"effort\":\"low\",\"permissionMode\":\"plan\"")), mia))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.effort").value("low"))
                .andExpect(jsonPath("$.permissionMode").value("plan"))
                .andExpect(jsonPath("$.model").doesNotExist());
        mvc.perform(as(json(put(base + "/" + id), body("Builder", ",\"effort\":null,\"permissionMode\":\"\"")), mia))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.effort").doesNotExist())
                .andExpect(jsonPath("$.permissionMode").doesNotExist());
        mvc.perform(get(base).cookie(max)).andExpect(jsonPath("$[0].effort").doesNotExist());
    }

    @Test
    void everyOfferedEffortAndPermissionModeIsAccepted() throws Exception {
        for (String effort : new String[] {"low", "medium", "high", "xhigh", "max"}) {
            mvc.perform(as(json(post(base), body("E-" + effort, ",\"effort\":\"" + effort + "\"")), mia))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.effort").value(effort));
        }
        for (String mode : new String[] {"plan", "acceptEdits", "auto", "dontAsk", "bypassPermissions"}) {
            mvc.perform(as(json(post(base), body("M-" + mode, ",\"permissionMode\":\"" + mode + "\"")), mia))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.permissionMode").value(mode));
        }
    }

    @Test
    void anUnknownEffortOrPermissionModeIsRefusedAndNothingIsCreated() throws Exception {
        mvc.perform(as(json(post(base), body("Bad", ",\"effort\":\"extreme\"")), mia))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("agent.invalid_effort"));
        for (String bad : new String[] {"yolo", "manual", "ACCEPTEDITS"}) {
            mvc.perform(as(json(post(base), body("Bad", ",\"permissionMode\":\"" + bad + "\"")), mia))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("agent.invalid_permission_mode"));
        }
        mvc.perform(get(base).cookie(mia)).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void theDatabaseRefusesAnUnknownEffortOrPermissionMode() {
        String id = UUID.randomUUID().toString();
        String insert = "INSERT INTO agent.agents (id, workspace_id, name, instructions, runtime_id, created_by, created_at, effort, permission_mode) "
                + "VALUES ('" + id + "', gen_random_uuid(), 'x', '', '%s', gen_random_uuid(), now(), %s, %s)";
        for (String[] bad : new String[][] {{"'extreme'", "NULL"}, {"NULL", "'manual'"}}) {
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.sql(insert.formatted(miasRuntime, bad[0], bad[1])).update())
                    .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        }
    }

    // ---- the picture -------------------------------------------------------------------------------------

    @Test
    void thePictureIsUploadedFetchedReplacedAndRemoved() throws Exception {
        String id = createAgent("Builder");

        String url = JsonPath.read(
                mvc.perform(avatarUpload(id, PNG, mia))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.avatarUrl").isString())
                        .andReturn().getResponse().getContentAsString(),
                "$.avatarUrl");
        assertThat(url).startsWith("/api/workspaces/" + workspaceId + "/agents/" + id + "/avatar/");
        mvc.perform(get(url).cookie(max))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("immutable")))
                .andExpect(content().bytes(PNG));
        mvc.perform(get(base).cookie(max)).andExpect(jsonPath("$[0].avatarUrl").value(url));

        String second = JsonPath.read(
                mvc.perform(avatarUpload(id, PNG, owner)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(),
                "$.avatarUrl");
        assertThat(second).isNotEqualTo(url);
        mvc.perform(get(url).cookie(max)).andExpect(status().isNotFound());
        mvc.perform(get(second).cookie(max)).andExpect(status().isOk());

        mvc.perform(as(delete(base + "/" + id + "/avatar"), mia))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").doesNotExist());
        mvc.perform(get(second).cookie(max)).andExpect(status().isNotFound());
    }

    @Test
    void aFileThatIsNotAPngJpegOrWebpIsRefusedWhateverItIsCalled() throws Exception {
        String id = createAgent("Builder");
        byte[] svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".getBytes();

        mvc.perform(avatarUpload(id, svg, mia))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("avatar.unsupported_type"));
        mvc.perform(avatarUpload(id, new byte[0], mia))
                .andExpect(status().isBadRequest());
        mvc.perform(get(base + "/" + id).cookie(mia)).andExpect(jsonPath("$.avatarUrl").doesNotExist());
    }

    @Test
    void aPictureOverTwoMegabytesIsRefused() throws Exception {
        String id = createAgent("Builder");

        mvc.perform(avatarUpload(id, Arrays.copyOf(PNG, 2 * 1024 * 1024 + 1), mia))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("avatar.too_large"));
    }

    @Test
    void onlyTheCreatorAdminsAndOwnersChangeThePictureAndOutsidersSeeNothing() throws Exception {
        String id = createAgent("Builder");
        String url = JsonPath.read(
                mvc.perform(avatarUpload(id, PNG, mia)).andReturn().getResponse().getContentAsString(), "$.avatarUrl");

        mvc.perform(avatarUpload(id, PNG, max)).andExpect(status().isForbidden());
        mvc.perform(as(delete(base + "/" + id + "/avatar"), max)).andExpect(status().isForbidden());
        mvc.perform(avatarUpload(id, PNG, outsider)).andExpect(status().isNotFound());
        mvc.perform(get(url).cookie(outsider)).andExpect(status().isNotFound());
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
        mvc.perform(get(url).cookie(max)).andExpect(status().isOk());
    }

    @Test
    void anArchivedAgentCannotChangeItsPicture() throws Exception {
        String id = createAgent("Builder");
        mvc.perform(as(post(base + "/" + id + "/archive"), mia)).andExpect(status().isOk());

        mvc.perform(avatarUpload(id, PNG, mia))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("agent.archived"));
    }

    @Test
    void theAssigneeOfAnIssueShowsThePictureOfItsAgent() throws Exception {
        String id = createAgent("Builder");
        String url = JsonPath.read(
                mvc.perform(avatarUpload(id, PNG, mia)).andReturn().getResponse().getContentAsString(), "$.avatarUrl");
        String issues = "/api/workspaces/" + workspaceId + "/issues";
        String issue = JsonPath.read(
                mvc.perform(as(json(post(issues), "{\"projectId\":\"" + projectIn(workspaceId, owner) + "\",\"title\":\"Pic\",\"assignee\":{\"type\":\"agent\",\"id\":\"" + id + "\"}}"), mia))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.assignee.avatarUrl").value(url))
                        .andReturn().getResponse().getContentAsString(),
                "$.id");

        mvc.perform(get(issues + "/" + issue).cookie(max)).andExpect(jsonPath("$.assignee.avatarUrl").value(url));
    }

    // ---- skills ------------------------------------------------------------------------------------------

    @Test
    void skillsAreAddedListedEditedAndDeleted() throws Exception {
        String id = createAgent("Builder");

        String review = addSkill(id, REVIEW);
        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"" + RELEASE + "\"}"), mia))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("release"))
                .andExpect(jsonPath("$.description").value("Ships it."))
                .andExpect(jsonPath("$.content").value(RELEASE.replace("\\n", "\n")));
        mvc.perform(get(skillsOf(id)).cookie(max))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].name").value("code-review"))
                .andExpect(jsonPath("$[1].name").value("release"));
        mvc.perform(get(base + "/" + id).cookie(max)).andExpect(jsonPath("$.skillCount").value(2));

        mvc.perform(as(json(put(skillsOf(id) + "/" + review),
                        "{\"content\":\"---\\nname: security-review\\ndescription: Looks for holes.\\n---\\nCheck inputs.\\n\"}"), mia))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(review))
                .andExpect(jsonPath("$.name").value("security-review"));
        mvc.perform(as(delete(skillsOf(id) + "/" + review), mia)).andExpect(status().isNoContent());
        mvc.perform(get(skillsOf(id)).cookie(max)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get(base + "/" + id).cookie(max)).andExpect(jsonPath("$.skillCount").value(1));
    }

    @Test
    void windowsLineEndingsInAnUploadedFileAreStoredAsNewlines() throws Exception {
        String id = createAgent("Builder");

        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"---\\r\\nname: code-review\\r\\ndescription: d\\r\\n---\\r\\nBody\\r\\n\"}"), mia))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.content").value("---\nname: code-review\ndescription: d\n---\nBody\n"));
    }

    @Test
    void aBadSkillIsRefusedWithTheMatchingCode() throws Exception {
        String id = createAgent("Builder");

        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"just markdown\"}"), mia))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("skill.invalid_format"));
        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"---\\nname: Bad Name\\ndescription: d\\n---\\n\"}"), mia))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("skill.invalid_name"));
        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"---\\nname: fine\\n---\\n\"}"), mia))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("skill.invalid_description"));
        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"---\\nname: a\\ndescription: d\\n---\\n" + "x".repeat(50_001) + "\"}"), mia))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("skill.too_large"));
        mvc.perform(as(json(post(skillsOf(id)), "{}"), mia)).andExpect(status().isBadRequest());
        mvc.perform(get(skillsOf(id)).cookie(mia)).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void aNameIsUniquePerAgentAndAnAgentHasAtMostTwentySkills() throws Exception {
        String id = createAgent("Builder");
        addSkill(id, REVIEW);

        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"" + REVIEW + "\"}"), mia))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("skill.name_taken"));
        String other = createAgent("Other");
        addSkill(other, REVIEW);

        for (int i = 2; i <= 20; i++) {
            addSkill(id, "---\\nname: skill-" + i + "\\ndescription: d\\n---\\n");
        }
        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"" + RELEASE + "\"}"), mia))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("skill.limit_reached"));
    }

    @Test
    void onlyTheCreatorAdminsAndOwnersChangeSkillsAndOutsidersSeeNothing() throws Exception {
        String id = createAgent("Builder");
        String skill = addSkill(id, REVIEW);

        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"" + RELEASE + "\"}"), max)).andExpect(status().isForbidden());
        mvc.perform(as(json(put(skillsOf(id) + "/" + skill), "{\"content\":\"" + RELEASE + "\"}"), max)).andExpect(status().isForbidden());
        mvc.perform(as(delete(skillsOf(id) + "/" + skill), max)).andExpect(status().isForbidden());
        mvc.perform(get(skillsOf(id)).cookie(outsider)).andExpect(status().isNotFound());
        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"" + RELEASE + "\"}"), owner)).andExpect(status().isCreated());
        mvc.perform(get(skillsOf(id)).cookie(max)).andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void writesWithoutACsrfTokenAreRefused() throws Exception {
        String id = createAgent("Builder");

        mvc.perform(json(post(skillsOf(id)), "{\"content\":\"" + REVIEW + "\"}").cookie(mia)).andExpect(status().isForbidden());
    }

    @Test
    void anUnknownSkillIsNotFoundAndAnArchivedAgentsSkillsAreFrozen() throws Exception {
        String id = createAgent("Builder");
        String skill = addSkill(id, REVIEW);
        mvc.perform(as(json(put(skillsOf(id) + "/" + UUID.randomUUID()), "{\"content\":\"" + REVIEW + "\"}"), mia))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("skill.not_found"));

        mvc.perform(as(post(base + "/" + id + "/archive"), mia)).andExpect(status().isOk());

        mvc.perform(as(json(post(skillsOf(id)), "{\"content\":\"" + RELEASE + "\"}"), mia)).andExpect(status().isConflict());
        mvc.perform(as(delete(skillsOf(id) + "/" + skill), mia)).andExpect(status().isConflict());
        mvc.perform(get(skillsOf(id)).cookie(max)).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void theDatabaseKeepsSkillNamesSafeAndUniquePerAgent() throws Exception {
        String id = createAgent("Builder");
        addSkill(id, REVIEW);
        String insert = "INSERT INTO agent.skills (id, workspace_id, agent_id, name, description, content, created_at, updated_at) "
                + "VALUES (gen_random_uuid(), '" + workspaceId + "', '" + id + "', '%s', 'd', 'c', now(), now())";

        for (String bad : new String[] {"../escape", "Upper", "two--hyphens", "a b", "code-review"}) {
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.sql(insert.formatted(bad)).update())
                    .as(bad)
                    .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        }
    }
}
