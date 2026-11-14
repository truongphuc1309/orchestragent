package com.orchestragent.agent.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.agent.application.Fakes.FakeAccess;
import com.orchestragent.agent.application.Fakes.InMemoryAgents;
import com.orchestragent.agent.application.Fakes.InMemoryRuntimes;
import com.orchestragent.agent.application.Fakes.InMemorySkills;
import com.orchestragent.agent.application.Fakes.MutableClock;
import com.orchestragent.agent.application.TaskFakes.FakeAttachments;
import com.orchestragent.agent.application.TaskFakes.FakeIssues;
import com.orchestragent.agent.application.TaskFakes.InMemoryMessages;
import com.orchestragent.agent.application.TaskFakes.InMemoryTasks;
import com.orchestragent.agent.application.TaskFakes.Published;
import com.orchestragent.agent.application.TaskViews.AttachmentBrief;
import com.orchestragent.agent.application.TaskViews.ClaimedTask;
import com.orchestragent.agent.domain.Agent;
import com.orchestragent.agent.domain.AgentTask;
import com.orchestragent.agent.domain.Runtime;
import com.orchestragent.agent.domain.TaskTrigger;
import com.orchestragent.issue.contract.ActorType;
import com.orchestragent.issue.contract.AttachmentContent;
import com.orchestragent.issue.contract.AttachmentDetails;
import com.orchestragent.issue.contract.IssueDetails;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * The files of a task: what a claim lists, which files a daemon may download, and when it may upload what the agent made.
 * The point of most tests is who may NOT: another person's daemon, a task that is not active, a file of another issue.
 */
class TaskAttachmentsTest {

    private final MutableClock clock = new MutableClock();
    private final InMemoryRuntimes runtimes = new InMemoryRuntimes();
    private final InMemoryAgents agents = new InMemoryAgents();
    private final InMemoryTasks tasks = new InMemoryTasks(TaskFakes.statusOf(runtimes));
    private final FakeIssues issues = new FakeIssues();
    private final FakeAttachments files = new FakeAttachments();
    private final FakeAccess access = new FakeAccess();
    private final TaskExecutionService service = new TaskExecutionService(
            tasks, new InMemoryMessages(), agents, new InMemorySkills(), runtimes, issues, files, access,
            new TaskEvents(new Published(), clock), clock);

    private final UUID workspace = UUID.randomUUID();
    private final UUID ada = UUID.randomUUID();
    private final UUID bob = UUID.randomUUID();
    private final Runtime adasRuntime;
    private final Agent builder;
    private final IssueDetails issue;
    private final IssueDetails otherIssue;

    {
        access.join(workspace, ada, WorkspaceRole.MEMBER);
        access.join(workspace, bob, WorkspaceRole.MEMBER);
        adasRuntime = TaskFakes.runtime(runtimes, workspace, ada, "ada-pc", clock.instant());
        TaskFakes.runtime(runtimes, workspace, bob, "bob-pc", clock.instant());
        builder = Agent.create(workspace, "Builder", "Write clean code.", adasRuntime.id(), "sonnet", ada, clock.instant());
        agents.save(builder);
        issue = issues.add(workspace, 7, ActorType.AGENT, builder.id().value(), "todo");
        otherIssue = issues.add(workspace, 8, ActorType.AGENT, builder.id().value(), "todo");
    }

    private AgentTask queue(IssueDetails forIssue) {
        clock.advance(Duration.ofSeconds(1));
        AgentTask task = AgentTask.queue(
                workspace, forIssue.id(), builder.id(), adasRuntime.id(), TaskTrigger.ASSIGNED, null, UUID.randomUUID(), 1,
                clock.instant());
        tasks.save(task);
        return task;
    }

    private AgentTask claimed() {
        AgentTask task = queue(issue);
        service.claim(ada, List.of(adasRuntime.id().value()), 5);
        return task;
    }

    private AgentTask running() {
        AgentTask task = claimed();
        service.start(ada, task.id().value());
        return task;
    }

    private static InputStream bytes(String text) {
        return new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8));
    }

    private static String read(AttachmentContent content) throws IOException {
        try (content) {
            return new String(content.stream().readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    // ---- the claim lists the files -----------------------------------------------------------------------

    @Test
    void theClaimListsTheFilesOfTheIssueAndOfEachComment() {
        UUID comment = issues.commentBy(issue, ActorType.MEMBER, UUID.randomUUID(), "See the log", clock.instant());
        UUID plain = issues.commentBy(issue, ActorType.MEMBER, UUID.randomUUID(), "No file here", clock.instant());
        AttachmentDetails ofIssue = files.add(workspace, issue.id(), null, "spec.pdf", "spec");
        AttachmentDetails ofComment = files.add(workspace, issue.id(), comment, "build.log", "log");
        files.add(workspace, otherIssue.id(), null, "elsewhere.txt", "not for this task");
        queue(issue);

        ClaimedTask task = service.claim(ada, List.of(adasRuntime.id().value()), 5).getFirst();

        assertThat(task.issue().attachments()).extracting(AttachmentBrief::id).containsExactly(ofIssue.id());
        assertThat(task.comments()).hasSize(2);
        assertThat(task.comments().get(0).attachments()).extracting(AttachmentBrief::fileName).containsExactly("build.log");
        assertThat(task.comments().get(0).attachments().getFirst().id()).isEqualTo(ofComment.id());
        assertThat(task.comments().get(0).attachments().getFirst().sizeBytes()).isEqualTo(3);
        assertThat(task.comments().get(1).attachments()).isEmpty();
        assertThat(plain).isNotNull();
    }

    @Test
    void anIssueWithoutFilesHasEmptyListsNotNull() {
        queue(issue);

        ClaimedTask task = service.claim(ada, List.of(adasRuntime.id().value()), 5).getFirst();

        assertThat(task.issue().attachments()).isEmpty();
    }

    // ---- download ----------------------------------------------------------------------------------------

    @Test
    void theDaemonOfAClaimedOrRunningTaskDownloadsAFileOfItsOwnIssue() throws IOException {
        AttachmentDetails file = files.add(workspace, issue.id(), null, "spec.txt", "the spec");
        AgentTask task = claimed();

        assertThat(read(service.openAttachment(ada, task.id().value(), file.id()))).isEqualTo("the spec");
        service.start(ada, task.id().value());
        assertThat(read(service.openAttachment(ada, task.id().value(), file.id()))).isEqualTo("the spec");
    }

    @Test
    void aFileOfAnotherIssueIsNotFoundEvenWithAValidTask() {
        AttachmentDetails elsewhere = files.add(workspace, otherIssue.id(), null, "elsewhere.txt", "secret");
        AgentTask task = claimed();

        assertThatThrownBy(() -> service.openAttachment(ada, task.id().value(), elsewhere.id()))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.openAttachment(ada, task.id().value(), UUID.randomUUID()))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void anotherPersonsDaemonCannotDownloadForATaskThatIsNotTheirs() {
        AttachmentDetails file = files.add(workspace, issue.id(), null, "spec.txt", "the spec");
        AgentTask task = claimed();

        assertThatThrownBy(() -> service.openAttachment(bob, task.id().value(), file.id()))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void aTaskThatIsNotActiveGivesNoFiles() {
        AttachmentDetails file = files.add(workspace, issue.id(), null, "spec.txt", "the spec");
        AgentTask waiting = queue(issue);

        assertThatThrownBy(() -> service.openAttachment(ada, waiting.id().value(), file.id()))
                .as("queued: not handed to a daemon yet").isInstanceOf(ConflictException.class);

        service.claim(ada, List.of(adasRuntime.id().value()), 5);
        service.start(ada, waiting.id().value());
        service.complete(ada, waiting.id().value(), new TaskExecutionService.CompletionInput("done", null, null, null, null, null));

        assertThatThrownBy(() -> service.openAttachment(ada, waiting.id().value(), file.id()))
                .as("completed").isInstanceOf(ConflictException.class);
    }

    @Test
    void aFormerMemberGetsNoFilesAnyMore() {
        AttachmentDetails file = files.add(workspace, issue.id(), null, "spec.txt", "the spec");
        AgentTask task = running();
        access.leave(workspace, ada);

        assertThatThrownBy(() -> service.openAttachment(ada, task.id().value(), file.id()))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.addAttachment(ada, task.id().value(), "x.md", 1, bytes("x")))
                .isInstanceOf(NotFoundException.class);
    }

    // ---- upload ------------------------------------------------------------------------------------------

    @Test
    void aRunningTaskStagesAFileForItsOwnIssueAndAgent() {
        AgentTask task = running();

        AttachmentDetails stored = service.addAttachment(ada, task.id().value(), "report.md", 6, bytes("report"));

        assertThat(stored.fileName()).isEqualTo("report.md");
        assertThat(files.staged).singleElement().satisfies(staged -> {
            assertThat(staged.workspaceId()).isEqualTo(workspace);
            assertThat(staged.issueId()).isEqualTo(issue.id());
            assertThat(staged.agentId()).isEqualTo(builder.id().value());
            assertThat(staged.taskId()).isEqualTo(task.id().value());
            assertThat(new String(staged.content(), StandardCharsets.UTF_8)).isEqualTo("report");
        });
    }

    @Test
    void aTaskThatHasNotStartedOrHasFinishedCannotUpload() {
        AgentTask claimed = claimed();

        assertThatThrownBy(() -> service.addAttachment(ada, claimed.id().value(), "x.md", 1, bytes("x")))
                .as("handed over but not started").isInstanceOf(ConflictException.class);

        service.start(ada, claimed.id().value());
        service.complete(ada, claimed.id().value(), new TaskExecutionService.CompletionInput("done", null, null, null, null, null));
        assertThatThrownBy(() -> service.addAttachment(ada, claimed.id().value(), "x.md", 1, bytes("x")))
                .as("completed").isInstanceOf(ConflictException.class);
        assertThat(files.staged).isEmpty();
    }

    @Test
    void anotherPersonsDaemonCannotUploadForATaskThatIsNotTheirs() {
        AgentTask task = running();

        assertThatThrownBy(() -> service.addAttachment(bob, task.id().value(), "x.md", 1, bytes("x")))
                .isInstanceOf(NotFoundException.class);
        assertThat(files.staged).isEmpty();
    }
}
