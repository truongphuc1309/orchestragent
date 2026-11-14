package com.orchestragent.issue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.orchestragent.agent.TaskWorkflowTestBase;
import com.orchestragent.platform.storage.ObjectStorage;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Files on issues and comments through the real API, real database and real object storage: who may upload, read and
 * delete, that a download can never run as a page, that the files of an issue go with it, and the daemon's two
 * calls (download for a task, upload of what the agent made) with the API token and nothing else.
 */
class AttachmentApiTest extends TaskWorkflowTestBase {

    @Autowired
    ObjectStorage storage;

    @BeforeEach
    void setUp() throws Exception {
        setUpWorld();
    }

    // ---- helpers -----------------------------------------------------------------------------------------

    private String attachmentsOf(String issueId) {
        return issuesBase + "/" + issueId + "/attachments";
    }

    private ResultActions uploadFile(Cookie by, String url, String name, byte[] content) throws Exception {
        return mvc.perform(multipart(url).file(new MockMultipartFile("file", name, "text/html", content)).cookie(by).with(xsrf()));
    }

    private String upload(Cookie by, String issueId, String name, String content) throws Exception {
        return uploadFile(by, attachmentsOf(issueId), name, content.getBytes(StandardCharsets.UTF_8))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    private String stage(Cookie by, String issueId, String name, String content) throws Exception {
        return JsonPath.read(
                uploadFile(by, issuesBase + "/" + issueId + "/comments/attachments", name, content.getBytes(StandardCharsets.UTF_8))
                        .andExpect(status().isCreated())
                        .andReturn().getResponse().getContentAsString(),
                "$.id");
    }

    private ResultActions commentWith(Cookie by, String issueId, String body, String... attachmentIds) throws Exception {
        String ids = attachmentIds.length == 0 ? "[]" : "[\"" + String.join("\",\"", attachmentIds) + "\"]";
        return mvc.perform(as(json(post(issuesBase + "/" + issueId + "/comments"),
                "{\"body\":\"" + body + "\",\"attachmentIds\":" + ids + "}"), by));
    }

    private MockHttpServletResponse download(Cookie by, String issueId, String id) throws Exception {
        return mvc.perform(get(attachmentsOf(issueId) + "/" + id + "/content").cookie(by)).andReturn().getResponse();
    }

    private static String objectKey(String issueId, String attachmentId) {
        return "issue/attachments/" + issueId + "/" + attachmentId;
    }

    private boolean stored(String issueId, String attachmentId) {
        return storage.get(objectKey(issueId, attachmentId)).isPresent();
    }

    private String commentsJson(String issueId) throws Exception {
        return mvc.perform(get(issuesBase + "/" + issueId + "/comments").cookie(mia)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
    }

    // ---- files of the issue ------------------------------------------------------------------------------

    @Test
    void aMemberUploadsAFileAndAnotherMemberDownloadsItAsOpaqueBytes() throws Exception {
        String issue = createIssue("With a file");

        String added = upload(mia, issue, "notes.txt", "hello world");

        String id = JsonPath.read(added, "$.id");
        assertThat(JsonPath.<String>read(added, "$.fileName")).isEqualTo("notes.txt");
        assertThat(JsonPath.<Integer>read(added, "$.sizeBytes")).isEqualTo(11);
        assertThat(JsonPath.<String>read(added, "$.uploader.type")).isEqualTo("member");
        assertThat(JsonPath.<String>read(added, "$.url")).isEqualTo(attachmentsOf(issue) + "/" + id + "/content");
        mvc.perform(get(attachmentsOf(issue)).cookie(max)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id));

        MockHttpServletResponse response = download(max, issue, id);
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(response.getContentAsString()).isEqualTo("hello world");
        assertThat(response.getContentLength()).isEqualTo(11);
        assertThat(stored(issue, id)).isTrue();
    }

    @Test
    void aFileIsNeverServedAsAPageWhateverItClaimsToBe() throws Exception {
        String issue = createIssue("Hostile file");
        String id = JsonPath.read(upload(mia, issue, "evil.html", "<html><script>alert(1)</script></html>"), "$.id");

        MockHttpServletResponse response = download(max, issue, id);

        assertThat(response.getContentType()).isEqualTo("application/octet-stream");
        assertThat(response.getHeader("Content-Disposition")).startsWith("attachment").contains("evil.html");
        assertThat(response.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(response.getHeader("Content-Security-Policy")).contains("sandbox").contains("default-src 'none'");
        assertThat(response.getHeader("Cache-Control")).contains("no-store");
    }

    @Test
    void theFileNameIsNeverAPathAndCannotInjectHeaders() throws Exception {
        String issue = createIssue("Odd names");

        String traversal = JsonPath.read(upload(mia, issue, "../../etc/passwd", "x"), "$.id");
        String injected = JsonPath.read(upload(mia, issue, "a\"b\r\nX-Evil: 1.txt", "x"), "$.id");
        String vietnamese = JsonPath.read(upload(mia, issue, "báo cáo.txt", "x"), "$.id");

        assertThat(JsonPath.<List<String>>read(mvc.perform(get(attachmentsOf(issue)).cookie(mia)).andReturn().getResponse().getContentAsString(), "$[*].fileName"))
                .contains("passwd", "báo cáo.txt")
                .noneMatch(name -> name.contains("/") || name.contains("\n") || name.contains("\r"));
        assertThat(stored(issue, traversal)).isTrue();
        assertThat(storage.get("issue/attachments/" + issue + "/passwd")).isEmpty();
        MockHttpServletResponse hostile = download(mia, issue, injected);
        assertThat(hostile.getHeader("Content-Disposition")).doesNotContain("\r").doesNotContain("\n");
        assertThat(hostile.getHeader("X-Evil")).isNull();
        assertThat(download(mia, issue, vietnamese).getHeader("Content-Disposition")).contains("filename*=UTF-8''b%C3%A1o");
    }

    @Test
    void anOutsiderAndAnAnonymousVisitorGetNothing() throws Exception {
        String issue = createIssue("Private");
        String id = JsonPath.read(upload(mia, issue, "secret.txt", "secret"), "$.id");

        uploadFile(outsider, attachmentsOf(issue), "x.txt", new byte[] {1}).andExpect(status().isNotFound());
        mvc.perform(get(attachmentsOf(issue)).cookie(outsider)).andExpect(status().isNotFound());
        mvc.perform(get(attachmentsOf(issue) + "/" + id + "/content").cookie(outsider)).andExpect(status().isNotFound());
        mvc.perform(as(delete(attachmentsOf(issue) + "/" + id), outsider)).andExpect(status().isNotFound());
        mvc.perform(get(attachmentsOf(issue) + "/" + id + "/content")).andExpect(status().isUnauthorized());
        assertThat(stored(issue, id)).isTrue();
    }

    @Test
    void aFileIsNotReachableThroughAnotherIssueOrAnotherWorkspace() throws Exception {
        String issue = createIssue("One");
        String other = createIssue("Two");
        String id = JsonPath.read(upload(mia, issue, "a.txt", "a"), "$.id");

        assertThat(download(mia, other, id).getStatus()).isEqualTo(404);
        mvc.perform(as(delete(attachmentsOf(other) + "/" + id), mia)).andExpect(status().isNotFound());
        assertThat(download(outsider, issue, id).getStatus()).isEqualTo(404);
    }

    @Test
    void emptyAndTooLargeFilesAreRefused() throws Exception {
        String issue = createIssue("Limits");

        uploadFile(mia, attachmentsOf(issue), "empty.txt", new byte[0])
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("attachment.empty"));
        uploadFile(mia, attachmentsOf(issue), "big.bin", new byte[10 * 1024 * 1024 + 1])
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("attachment.too_large"));
        uploadFile(mia, attachmentsOf(issue), "   ", new byte[] {1})
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("attachment.invalid_name"));

        mvc.perform(get(attachmentsOf(issue)).cookie(mia)).andExpect(jsonPath("$").isEmpty());
        assertThat(jdbc.sql("SELECT count(*) FROM issue.attachments WHERE issue_id = ?")
                        .param(java.util.UUID.fromString(issue)).query(Long.class).single())
                .isZero();
    }

    @Test
    void onlyTheUploaderAnAdminOrAnOwnerDeletesAFileAndTheObjectGoesWithIt() throws Exception {
        String issue = createIssue("Deleting");
        String id = JsonPath.read(upload(mia, issue, "a.txt", "a"), "$.id");

        mvc.perform(as(delete(attachmentsOf(issue) + "/" + id), max)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("attachment.delete_forbidden"));
        assertThat(stored(issue, id)).isTrue();

        mvc.perform(as(delete(attachmentsOf(issue) + "/" + id), mia)).andExpect(status().isNoContent());
        assertThat(stored(issue, id)).as("the object is gone with the row").isFalse();
        assertThat(download(mia, issue, id).getStatus()).isEqualTo(404);

        String second = JsonPath.read(upload(max, issue, "b.txt", "b"), "$.id");
        mvc.perform(as(delete(attachmentsOf(issue) + "/" + second), olivia)).andExpect(status().isNoContent());
        assertThat(stored(issue, second)).isFalse();
    }

    @Test
    void deletingTheIssueRemovesItsFilesFromTheStore() throws Exception {
        String issue = createIssue("Going away");
        String kept = createIssue("Staying");
        String file = JsonPath.read(upload(mia, issue, "a.txt", "a"), "$.id");
        String staged = stage(mia, issue, "draft.txt", "d");
        String commentFile = stage(mia, issue, "c.txt", "c");
        commentWith(mia, issue, "with file", commentFile).andExpect(status().isCreated());
        String other = JsonPath.read(upload(mia, kept, "other.txt", "o"), "$.id");

        mvc.perform(as(delete(issuesBase + "/" + issue), mia)).andExpect(status().isNoContent());

        await().atMost(PATIENCE).untilAsserted(() -> {
            assertThat(stored(issue, file)).isFalse();
            assertThat(stored(issue, staged)).isFalse();
            assertThat(stored(issue, commentFile)).isFalse();
        });
        assertThat(stored(kept, other)).as("another issue's files stay").isTrue();
        assertThat(jdbc.sql("SELECT count(*) FROM issue.attachments WHERE issue_id = ?")
                        .param(java.util.UUID.fromString(issue)).query(Long.class).single())
                .isZero();
    }

    // ---- comments ----------------------------------------------------------------------------------------

    @Test
    void aCommentCarriesTheFilesItsWriterStaged() throws Exception {
        String issue = createIssue("Discussion");
        String first = stage(mia, issue, "a.txt", "aaa");
        String second = stage(mia, issue, "b.txt", "bbb");

        String created = commentWith(mia, issue, "Two files", first, second).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        assertThat(JsonPath.<List<String>>read(created, "$.attachments[*].fileName")).containsExactlyInAnyOrder("a.txt", "b.txt");
        String listed = commentsJson(issue);
        assertThat(JsonPath.<List<String>>read(listed, "$[0].attachments[*].id")).containsExactlyInAnyOrder(first, second);
        assertThat(download(max, issue, first).getContentAsString()).isEqualTo("aaa");
        mvc.perform(get(attachmentsOf(issue)).cookie(max)).andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void aCommentWithoutFilesHasAnEmptyListAndOldClientsStillWork() throws Exception {
        String issue = createIssue("Plain");

        mvc.perform(as(json(post(issuesBase + "/" + issue + "/comments"), "{\"body\":\"Just words\"}"), mia))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.attachments").isEmpty());
    }

    @Test
    void aStagedFileIsInvisibleToEveryoneButItsUploader() throws Exception {
        String issue = createIssue("Drafts");
        String id = stage(mia, issue, "draft.txt", "wip");

        mvc.perform(get(attachmentsOf(issue)).cookie(mia)).andExpect(jsonPath("$").isEmpty());
        assertThat(download(mia, issue, id).getStatus()).as("not even the uploader downloads a draft").isEqualTo(404);
        assertThat(download(max, issue, id).getStatus()).isEqualTo(404);
        mvc.perform(as(delete(attachmentsOf(issue) + "/" + id), max)).andExpect(status().isNotFound());
        mvc.perform(as(delete(attachmentsOf(issue) + "/" + id), olivia)).andExpect(status().isNotFound());
        assertThat(stored(issue, id)).isTrue();

        mvc.perform(as(delete(attachmentsOf(issue) + "/" + id), mia)).andExpect(status().isNoContent());
        assertThat(stored(issue, id)).isFalse();
    }

    @Test
    void aCommentCannotTakeSomeoneElsesDraftAnUnknownFileOrOneOfAnotherIssue() throws Exception {
        String issue = createIssue("Mine");
        String other = createIssue("Other");
        String theirs = stage(max, issue, "theirs.txt", "x");
        String elsewhere = stage(mia, other, "elsewhere.txt", "x");

        commentWith(mia, issue, "Taking it", theirs).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("attachment.invalid_ids"));
        commentWith(mia, issue, "Taking it", elsewhere).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("attachment.invalid_ids"));
        commentWith(mia, issue, "Taking it", java.util.UUID.randomUUID().toString()).andExpect(status().isBadRequest());
        assertThat(commentBodies(issue)).isEmpty();
        // Max can still use his own draft, which the failed attempts left alone.
        commentWith(max, issue, "Mine after all", theirs).andExpect(status().isCreated());
    }

    @Test
    void aCommentCannotCarryMoreThanTenFilesOrReuseAFile() throws Exception {
        String issue = createIssue("Many");
        List<String> ids = new ArrayList<>();
        for (int i = 0; i < 11; i++) {
            ids.add(stage(mia, issue, "f" + i + ".txt", "x"));
        }

        commentWith(mia, issue, "Too many", ids.toArray(String[]::new)).andExpect(status().isBadRequest());
        commentWith(mia, issue, "Ten", ids.subList(0, 10).toArray(String[]::new)).andExpect(status().isCreated());
        commentWith(mia, issue, "Again", ids.getFirst()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("attachment.invalid_ids"));
    }

    // ---- the daemon --------------------------------------------------------------------------------------

    private ResultActions daemonDownload(String token, String taskId, String attachmentId) throws Exception {
        return mvc.perform(daemon(get("/api/daemon/tasks/" + taskId + "/attachments/" + attachmentId), token));
    }

    private ResultActions daemonUpload(String token, String taskId, String name, String content) throws Exception {
        return mvc.perform(multipart("/api/daemon/tasks/" + taskId + "/attachments")
                .file(new MockMultipartFile("file", name, "application/x-msdownload", content.getBytes(StandardCharsets.UTF_8))).header("Authorization", "Bearer " + token));
    }

    /** An issue assigned to the agent with a file on the issue and a file on a comment; returns the claimed task's ID. */
    private String claimedTaskWithFiles(String issue, String[] ids) throws Exception {
        ids[0] = JsonPath.read(upload(mia, issue, "spec.txt", "the spec"), "$.id");
        String onComment = stage(max, issue, "log.txt", "the log");
        ids[1] = onComment;
        commentWith(max, issue, "Please read the log", onComment).andExpect(status().isCreated());
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");
        return claimedTaskIds(claim(miaToken, 1, runtimeId)).getFirst();
    }

    @Test
    void theClaimListsTheFilesOfTheIssueAndOfItsComments() throws Exception {
        String issue = createIssue("Needs files");
        String[] ids = new String[2];
        String ignored = JsonPath.read(upload(mia, issue, "extra.txt", "x"), "$.id");
        stage(mia, issue, "draft.txt", "never visible");
        ids[0] = JsonPath.read(upload(mia, issue, "spec.txt", "the spec"), "$.id");
        ids[1] = stage(max, issue, "log.txt", "the log");
        commentWith(max, issue, "Please read the log", ids[1]).andExpect(status().isCreated());
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");

        String claim = claim(miaToken, 1, runtimeId);

        assertThat(JsonPath.<List<String>>read(claim, "$.tasks[0].issue.attachments[*].fileName"))
                .containsExactlyInAnyOrder("extra.txt", "spec.txt");
        assertThat(JsonPath.<List<String>>read(claim, "$.tasks[0].comments[*].attachments[*].fileName")).containsExactly("log.txt");
        assertThat(JsonPath.<List<String>>read(claim, "$.tasks[0].issue.attachments[*].id")).contains(ignored, ids[0]);
        assertThat(claim).doesNotContain("never visible").doesNotContain("draft.txt");
    }

    @Test
    void anAgentMentionedWithAFileGetsThatCommentsFile() throws Exception {
        String reviewerName = "Rev" + shortId();
        createAgent(mia, reviewerName, runtimeId);
        String issue = createIssue("Please review");
        String file = stage(max, issue, "diff.patch", "--- a\n+++ b");

        commentWith(max, issue, "@" + reviewerName + " please review the patch", file).andExpect(status().isCreated());
        awaitNewestTask(issue, "queued");

        String claim = claim(miaToken, 1, runtimeId);
        assertThat(JsonPath.<String>read(claim, "$.tasks[0].trigger")).isEqualTo("mention");
        assertThat(JsonPath.<List<String>>read(claim, "$.tasks[0].comments[*].attachments[*].id")).containsExactly(file);
    }

    @Test
    void theDaemonDownloadsAFileOfItsTaskWithTheTokenOnly() throws Exception {
        String issue = createIssue("Download");
        String[] ids = new String[2];
        String task = claimedTaskWithFiles(issue, ids);

        MockHttpServletResponse response = daemonDownload(miaToken, task, ids[0]).andExpect(status().isOk())
                .andReturn().getResponse();
        assertThat(response.getContentAsString()).isEqualTo("the spec");
        assertThat(response.getContentType()).isEqualTo("application/octet-stream");
        assertThat(response.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(daemonDownload(miaToken, task, ids[1]).andReturn().getResponse().getContentAsString()).isEqualTo("the log");

        mvc.perform(get("/api/daemon/tasks/" + task + "/attachments/" + ids[0]).cookie(mia)).andExpect(status().isUnauthorized());
        start(miaToken, task);
        daemonDownload(miaToken, task, ids[0]).andExpect(status().isOk());
    }

    @Test
    void anotherPersonsTokenAndAFileOfAnotherIssueGetNothing() throws Exception {
        String issue = createIssue("Guarded");
        String elsewhere = createIssue("Elsewhere");
        String foreign = JsonPath.read(upload(mia, elsewhere, "foreign.txt", "not for this task"), "$.id");
        String draft = stage(mia, issue, "draft.txt", "draft");
        String[] ids = new String[2];
        String task = claimedTaskWithFiles(issue, ids);

        daemonDownload(maxToken, task, ids[0]).andExpect(status().isNotFound());
        daemonDownload(miaToken, task, foreign).andExpect(status().isNotFound());
        daemonDownload(miaToken, task, draft).andExpect(status().isNotFound());
        daemonDownload(miaToken, task, java.util.UUID.randomUUID().toString()).andExpect(status().isNotFound());
        mvc.perform(get("/api/daemon/tasks/" + task + "/attachments/" + ids[0])).andExpect(status().isUnauthorized());
    }

    @Test
    void aFinishedTaskCannotDownloadAnyMore() throws Exception {
        String issue = createIssue("Done soon");
        String[] ids = new String[2];
        String task = claimedTaskWithFiles(issue, ids);
        start(miaToken, task);
        complete(miaToken, task, "All done", "session-1");

        daemonDownload(miaToken, task, ids[0]).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("task.not_active"));
    }

    @Test
    void theFilesAnAgentMakesBecomeAttachmentsOfItsResultComment() throws Exception {
        String issue = createIssue("Produce a report");
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");
        String task = claimedTaskIds(claim(miaToken, 1, runtimeId)).getFirst();

        daemonUpload(miaToken, task, "report.md", "early").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("task.not_active"));
        start(miaToken, task);
        String stored = daemonUpload(miaToken, task, "../../report.md", "# Report")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fileName").value("report.md"))
                .andReturn().getResponse().getContentAsString();
        String fileId = JsonPath.read(stored, "$.id");

        mvc.perform(get(attachmentsOf(issue)).cookie(mia)).andExpect(jsonPath("$").isEmpty());
        assertThat(download(mia, issue, fileId).getStatus()).as("hidden until the result comment exists").isEqualTo(404);

        complete(miaToken, task, "Here is the report", "session-1");

        await().atMost(PATIENCE).untilAsserted(() -> {
            String comments = commentsJson(issue);
            assertThat(JsonPath.<List<String>>read(comments, "$[?(@.author.type=='agent')].attachments[*].id")).containsExactly(fileId);
        });
        MockHttpServletResponse response = download(max, issue, fileId);
        assertThat(response.getContentAsString()).isEqualTo("# Report");
        assertThat(response.getHeader("Content-Disposition")).startsWith("attachment");
        assertThat(JsonPath.<List<String>>read(commentsJson(issue), "$[?(@.author.type=='agent')].attachments[*].uploader.type")).containsExactly("agent");
        assertThat(download(outsider, issue, fileId).getStatus()).isEqualTo(404);
    }

    @Test
    void aTaskCanAttachAtMostTenFilesAndEveryOneIsLimitedLikeAPersonsUpload() throws Exception {
        String issue = createIssue("Many outputs");
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");
        String task = claimedTaskIds(claim(miaToken, 1, runtimeId)).getFirst();
        start(miaToken, task);

        for (int i = 0; i < 10; i++) {
            daemonUpload(miaToken, task, "f" + i + ".txt", "x").andExpect(status().isCreated());
        }
        daemonUpload(miaToken, task, "f10.txt", "x").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("attachment.too_many"));
        mvc.perform(multipart("/api/daemon/tasks/" + task + "/attachments")
                        .file(new MockMultipartFile("file", "big.bin", null, new byte[10 * 1024 * 1024 + 1])).header("Authorization", "Bearer " + miaToken))
                .andExpect(status().isBadRequest());
        daemonUpload(miaToken, task, "empty.txt", "").andExpect(status().isBadRequest());
    }

    @Test
    void anotherPersonsTokenAndAFailedTaskStageNothingVisible() throws Exception {
        String issue = createIssue("No leaks");
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");
        String task = claimedTaskIds(claim(miaToken, 1, runtimeId)).getFirst();
        start(miaToken, task);

        daemonUpload(maxToken, task, "x.txt", "x").andExpect(status().isNotFound());
        mvc.perform(multipart("/api/daemon/tasks/" + task + "/attachments").file(new MockMultipartFile("file", "x.txt", null, new byte[] {1}))
                        .cookie(mia).with(xsrf()))
                .andExpect(status().isUnauthorized());
        String fileId = JsonPath.read(daemonUpload(miaToken, task, "half.txt", "half done").andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");

        fail(miaToken, task, "it broke", "agent_error");

        await().atMost(PATIENCE).untilAsserted(() -> assertThat(commentBodies(issue)).isNotEmpty());
        assertStaysTrue(() -> {
            try {
                assertThat(download(mia, issue, fileId).getStatus()).isEqualTo(404);
                assertThat(JsonPath.<List<Object>>read(commentsJson(issue), "$[*].attachments[*]")).isEmpty();
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
    }

    @Test
    void aHumanSessionCannotCallTheDaemonFileEndpointsAndATokenCannotCallThePeopleOnes() throws Exception {
        String issue = createIssue("Two doors");
        String id = JsonPath.read(upload(mia, issue, "a.txt", "a"), "$.id");

        mvc.perform(daemon(get(attachmentsOf(issue) + "/" + id + "/content"), miaToken)).andExpect(status().isUnauthorized());
    }
}
