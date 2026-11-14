package com.orchestragent.agent;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Agents called by name in a comment, end to end: a person's comment and an agent's result both start the agents
 * they mention, an agent that is only mentioned does not move the issue through its workflow, and chains of agents
 * calling agents stop. Real events, a real database, a daemon played with HTTP calls.
 */
class MentionApiTest extends TaskWorkflowTestBase {

    private String reviewerName;
    private String reviewerId;
    private String builderName;

    @BeforeEach
    void setUp() throws Exception {
        setUpWorld();
        reviewerName = "Rev" + shortId();
        reviewerId = createAgent(mia, reviewerName, runtimeId);
        builderName = agentName(agentId);
    }

    private String agentName(String id) throws Exception {
        return JsonPath.read(
                mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get(agentsBase + "/" + id).cookie(mia))
                        .andReturn().getResponse().getContentAsString(),
                "$.name");
    }

    /** Claims what is waiting, runs it to the end with this output and returns the ID of the task. */
    private String runNext(String output) throws Exception {
        List<String> claimed = claimedTaskIds(claim(miaToken, 1, runtimeId));
        assertThat(claimed).hasSize(1);
        start(miaToken, claimed.getFirst());
        complete(miaToken, claimed.getFirst(), output, "session-" + shortId());
        return claimed.getFirst();
    }

    @Test
    void aPersonMentioningAnAgentOnAnIssueNotAssignedToItStartsIt() throws Exception {
        String issue = createIssue("Needs a second look");

        comment(max, issue, "@" + reviewerName + " can you look at this?");

        awaitNewestTask(issue, "queued");
        String body = tasksBody(issue);
        assertThat(JsonPath.<String>read(body, "$[0].trigger")).isEqualTo("mention");
        assertThat(JsonPath.<String>read(body, "$[0].agentId")).isEqualTo(reviewerId);
    }

    @Test
    void theMentionedAgentSeesItsTeammatesAndItsAnswerLeavesTheIssueWhereItWas() throws Exception {
        String issue = createIssue("Needs a second look");
        comment(max, issue, "@" + reviewerName + " please check");
        awaitNewestTask(issue, "queued");

        String claimResponse = claim(miaToken, 1, runtimeId);
        String taskId = claimedTaskIds(claimResponse).getFirst();
        assertThat(JsonPath.<List<String>>read(claimResponse, "$.tasks[0].teammates")).contains(builderName).doesNotContain(reviewerName);
        assertThat(JsonPath.<String>read(claimResponse, "$.tasks[0].trigger")).isEqualTo("mention");
        start(miaToken, taskId);
        complete(miaToken, taskId, "Looks good to me.", "session-1");

        awaitNewestTask(issue, "completed");
        await().atMost(PATIENCE).untilAsserted(() -> assertThat(commentBodies(issue)).contains("Looks good to me."));
        assertThat(commentAuthorTypes(issue)).contains("agent");
        assertThat(issueState(issue)).as("a helper does not put the issue in review or in progress").isEqualTo("todo");
    }

    @Test
    void oneCommentCanStartSeveralAgentsAndTheyRunOneAfterTheOther() throws Exception {
        String issue = createIssue("Two opinions");

        comment(max, issue, "@" + reviewerName + " and @" + builderName + " both please");

        awaitTaskCount(issue, 2);
        assertThat(JsonPath.<List<String>>read(tasksBody(issue), "$[*].agentId")).containsExactlyInAnyOrder(reviewerId, agentId);
        assertThat(claimedTaskIds(claim(miaToken, 5, runtimeId))).as("one issue is never worked on twice at once").hasSize(1);
    }

    @Test
    void anAgentCanCallAnotherAgentInItsResult() throws Exception {
        String issue = createIssue("Build then review");
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");

        runNext("Implemented. @" + reviewerName + " please review the change.");

        await().atMost(PATIENCE).untilAsserted(() -> assertThat(taskStatuses(issue)).hasSize(2));
        String body = tasksBody(issue);
        assertThat(JsonPath.<String>read(body, "$[0].trigger")).isEqualTo("mention");
        assertThat(JsonPath.<String>read(body, "$[0].agentId")).isEqualTo(reviewerId);
        assertThat(JsonPath.<String>read(body, "$[0].status")).isEqualTo("queued");

        runNext("Reviewed: fine.");

        awaitNewestTask(issue, "completed");
        await().atMost(PATIENCE).untilAsserted(() -> assertThat(commentBodies(issue)).contains("Reviewed: fine."));
        assertThat(issueState(issue)).as("the assignee's result still waits for a person").isEqualTo("in_review");
    }

    @Test
    void agentsCallingEachOtherStopAfterAFewHops() throws Exception {
        String issue = createIssue("Ping pong");
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");

        // builder (a person's assignment) -> reviewer -> builder -> reviewer, then the chain is cut.
        runNext("Done. @" + reviewerName + " review please.");
        awaitTaskCount(issue, 2);
        runNext("Not good. @" + builderName + " fix it.");
        awaitTaskCount(issue, 3);
        runNext("Fixed. @" + reviewerName + " again.");
        awaitTaskCount(issue, 4);
        runNext("Still not. @" + builderName + " once more.");

        assertStaysTrue(() -> {
            try {
                assertThat(taskIds(issue)).hasSize(4);
                assertThat(taskStatuses(issue)).doesNotContain("queued");
            } catch (Exception e) {
                throw new AssertionError(e);
            }
        });
    }

    @Test
    void anAgentCannotWakeItselfByMentioningItsOwnName() throws Exception {
        String issue = createIssue("Talking to myself");
        assign(issue, agentId);
        awaitNewestTask(issue, "queued");

        runNext("Done, thanks @" + builderName + ".");

        awaitNewestTask(issue, "completed");
        assertStaysTrue(() -> {
            try {
                assertThat(taskIds(issue)).hasSize(1);
            } catch (Exception e) {
                throw new AssertionError(e);
            }
        });
    }

    @Test
    void aMentionedAgentThatFailsLeavesTheIssueUnflagged() throws Exception {
        String issue = createIssue("Will fail");
        comment(max, issue, "@" + reviewerName + " try this");
        awaitNewestTask(issue, "queued");
        String taskId = claimedTaskIds(claim(miaToken, 1, runtimeId)).getFirst();
        start(miaToken, taskId);

        fail(miaToken, taskId, "boom", "agent_error");

        awaitNewestTask(issue, "failed");
        await().atMost(PATIENCE).untilAsserted(() -> assertThat(commentAuthorTypes(issue)).contains("system"));
        assertThat(issueState(issue)).isEqualTo("todo");
    }
}
