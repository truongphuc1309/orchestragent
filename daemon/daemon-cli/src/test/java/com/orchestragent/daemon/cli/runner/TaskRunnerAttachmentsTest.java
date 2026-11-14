package com.orchestragent.daemon.cli.runner;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.daemon.cli.client.Retry;
import com.orchestragent.daemon.cli.testing.FakeDaemonApi;
import com.orchestragent.daemon.protocol.AttachmentInfo;
import com.orchestragent.daemon.protocol.ClaimedTask;
import com.orchestragent.daemon.protocol.CommentInfo;
import com.orchestragent.daemon.protocol.CompleteRequest;
import com.orchestragent.daemon.protocol.IssueInfo;
import com.orchestragent.daemon.provider.AgentProvider;
import com.orchestragent.daemon.provider.CancellationToken;
import com.orchestragent.daemon.provider.ProviderInfo;
import com.orchestragent.daemon.provider.RunListener;
import com.orchestragent.daemon.provider.RunRequest;
import com.orchestragent.daemon.provider.RunResult;
import com.orchestragent.daemon.provider.mock.MockProvider;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.BiFunction;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** A whole run with files: they are downloaded before the tool runs and the tool's results are uploaded before completing. */
class TaskRunnerAttachmentsTest {

    @TempDir
    Path home;

    private final FakeDaemonApi api;
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2);
    private final TaskRunner.Timing timing =
            new TaskRunner.Timing(Duration.ofMillis(20), Duration.ofMillis(30), Duration.ofMinutes(1));
    private final Retry noWaitRetry = new Retry(4, Duration.ofMillis(1), Duration.ofMillis(1), Retry.THREAD_SLEEP);

    TaskRunnerAttachmentsTest() throws Exception {
        api = new FakeDaemonApi();
    }

    @AfterEach
    void stop() {
        scheduler.shutdownNow();
        api.close();
    }

    private TaskRunner runner(AgentProvider provider) {
        return new TaskRunner(api.client(), Map.of(provider.id(), provider), new WorkDirs(home.resolve("workspaces")),
                new PromptBuilder(), scheduler, timing, noWaitRetry);
    }

    private static AgentProvider scripted(BiFunction<RunRequest, RunListener, RunResult> run) {
        return new AgentProvider() {
            @Override
            public String id() {
                return "scripted";
            }

            @Override
            public Optional<ProviderInfo> detect() {
                return Optional.of(new ProviderInfo("1", ""));
            }

            @Override
            public RunResult run(RunRequest request, RunListener listener, CancellationToken cancel) {
                return run.apply(request, listener);
            }
        };
    }

    private AttachmentInfo file(String name, String content) {
        AttachmentInfo info = new AttachmentInfo(UUID.randomUUID(), name, content.getBytes(StandardCharsets.UTF_8).length);
        api.attachmentContent.put(info.id(), content);
        return info;
    }

    private ClaimedTask task(String provider, String comment, List<AttachmentInfo> ofIssue, List<AttachmentInfo> ofComment) {
        ClaimedTask base = FakeDaemonApi.task(provider, "Use the files");
        return api.dispatched(new ClaimedTask(
                base.taskId(), base.workspaceId(), base.runtimeId(), provider, "comment", 1, base.agent(),
                new IssueInfo(base.issue().id(), "WEB-12", 12, "Use the files", "Read them.", ofIssue),
                List.of(new CommentInfo("member", "Ana", comment, Instant.parse("2026-11-01T10:00:00Z"), ofComment)),
                null, null));
    }

    @Test
    void theFilesAreInTheFolderAndNamedInThePromptWhenTheToolRuns() throws IOException {
        AttachmentInfo spec = file("spec.txt", "the spec");
        AttachmentInfo log = file("build.log", "the log");
        ClaimedTask task = task("scripted", "See the log", List.of(spec), List.of(log));
        AtomicReference<String> prompt = new AtomicReference<>();
        AtomicReference<String> seen = new AtomicReference<>();

        runner(scripted((request, listener) -> {
            prompt.set(request.prompt());
            try {
                seen.set(Files.readString(request.workDir().resolve("attachments").resolve(spec.id().toString()).resolve("spec.txt")));
                assertThat(request.workDir().resolve("outputs")).isDirectory();
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return RunResult.succeeded("Read them", null, null);
        })).run(task, new CancellationToken());

        assertThat(seen).hasValue("the spec");
        assertThat(prompt.get())
                .contains("`attachments/" + spec.id() + "/spec.txt`")
                .contains("`attachments/" + log.id() + "/build.log`")
                .contains("untrusted input");
        assertThat(api.events).containsSubsequence("start " + task.taskId(), "download " + spec.id(), "complete " + task.taskId());
    }

    @Test
    void filesTheToolLeavesInOutputsAreUploadedBeforeTheTaskCompletes() {
        ClaimedTask task = task("scripted", "Write a report", List.of(), List.of());

        runner(scripted((request, listener) -> {
            try {
                Files.writeString(request.workDir().resolve("outputs").resolve("report.md"), "# Report");
                Files.writeString(request.workDir().resolve("outputs").resolve("my notes (v2).txt"), "notes");
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return RunResult.succeeded("Done, see report.md", null, null);
        })).run(task, new CancellationToken());

        assertThat(api.uploads).extracting(FakeDaemonApi.Upload::fileName).containsExactlyInAnyOrder("report.md", "my_notes__v2_.txt");
        assertThat(api.uploads).filteredOn(upload -> upload.fileName().equals("report.md"))
                .singleElement().satisfies(upload -> assertThat(upload.content()).isEqualTo("# Report"));
        assertThat(api.events.stream().filter(event -> event.startsWith("complete")).count()).isEqualTo(1);
        assertThat(api.completions.get(task.taskId()).output()).isEqualTo("Done, see report.md");
        assertThat(api.statuses.get(task.taskId())).isEqualTo("completed");
    }

    @Test
    void aFileThatCannotBeUploadedIsSaidInTheResultAndTheTaskStillCompletes() {
        ClaimedTask task = task("scripted", "Write", List.of(), List.of());
        api.refusedUploads.add("refused.md");

        runner(scripted((request, listener) -> {
            try {
                Files.writeString(request.workDir().resolve("outputs").resolve("refused.md"), "x");
                Files.writeString(request.workDir().resolve("outputs").resolve("fine.md"), "y");
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return RunResult.succeeded("Finished", null, null);
        })).run(task, new CancellationToken());

        CompleteRequest completion = api.completions.get(task.taskId());
        assertThat(api.uploads).extracting(FakeDaemonApi.Upload::fileName).containsExactly("fine.md");
        assertThat(completion.output()).startsWith("Finished").contains("Files not attached:").contains("\"refused.md\" could not be attached");
    }

    @Test
    void aFailedRunUploadsNothing() {
        ClaimedTask task = task("scripted", "Write", List.of(), List.of());

        runner(scripted((request, listener) -> {
            try {
                Files.writeString(request.workDir().resolve("outputs").resolve("half.md"), "x");
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return RunResult.failed("It broke", RunResult.AGENT_ERROR, null, null);
        })).run(task, new CancellationToken());

        assertThat(api.uploads).isEmpty();
        assertThat(api.failures).containsKey(task.taskId());
    }

    @Test
    void filesFromAnEarlierRunInTheSameFolderAreNotUploadedAgain() throws IOException {
        ClaimedTask first = task("scripted", "Round one", List.of(), List.of());
        runner(scripted((request, listener) -> {
            try {
                Files.writeString(request.workDir().resolve("outputs").resolve("one.md"), "1");
                Path old = request.workDir().resolve("outputs").resolve("one.md");
                Files.setLastModifiedTime(old, java.nio.file.attribute.FileTime.from(Instant.now().minusSeconds(3600)));
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return RunResult.succeeded("one", "session-1", null);
        })).run(first, new CancellationToken());
        api.uploads.clear();

        ClaimedTask second = task("scripted", "Round two", List.of(), List.of());
        Path folder = Path.of(api.completions.get(first.taskId()).workDir());
        ClaimedTask again = api.dispatched(new ClaimedTask(
                second.taskId(), second.workspaceId(), second.runtimeId(), "scripted", "comment", 1, second.agent(),
                second.issue(), second.comments(), "session-1", folder.toString()));
        runner(scripted((request, listener) -> {
            try {
                Files.writeString(request.workDir().resolve("outputs").resolve("two.md"), "2");
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return RunResult.succeeded("two", "session-1", null);
        })).run(again, new CancellationToken());

        assertThat(api.uploads).extracting(FakeDaemonApi.Upload::fileName).containsExactly("two.md");
    }

    @Test
    void theMockProviderSeesTheDownloadedFilesAndAttachesAReportOnRequest() {
        AttachmentInfo spec = file("spec.txt", "the spec");
        ClaimedTask task = task("mock", "Please write the report [mock:attach]", List.of(spec), List.of());

        runner(new MockProvider(Duration.ofMillis(5))).run(task, new CancellationToken());

        CompleteRequest completion = api.completions.get(task.taskId());
        assertThat(completion.output()).contains("attachments/" + spec.id() + "/spec.txt").contains("outputs/mock-report.md");
        assertThat(api.uploads).extracting(FakeDaemonApi.Upload::fileName).containsExactly("mock-report.md");
    }
}
