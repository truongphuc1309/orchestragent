package com.orchestragent.daemon.cli.runner;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.orchestragent.daemon.cli.runner.Attachments.Local;
import com.orchestragent.daemon.cli.testing.FakeDaemonApi;
import com.orchestragent.daemon.protocol.AttachmentInfo;
import com.orchestragent.daemon.protocol.ClaimedTask;
import com.orchestragent.daemon.protocol.CommentInfo;
import com.orchestragent.daemon.protocol.IssueInfo;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * The daemon's side of files in the work folder: what it downloads and where, and what it takes from {@code outputs/}.
 * The folder belongs to an agent that can run commands, so the tests that matter are about links and hostile names.
 */
class AttachmentsTest {

    @TempDir
    Path home;

    private final FakeDaemonApi api;
    private Path work;
    private Path outside;

    AttachmentsTest() throws Exception {
        api = new FakeDaemonApi();
    }

    @BeforeEach
    void folders() throws IOException {
        work = Files.createDirectories(home.resolve("work"));
        outside = Files.createDirectories(home.resolve("outside"));
    }

    @AfterEach
    void stop() {
        api.close();
    }

    private AttachmentInfo file(String name, String content) {
        AttachmentInfo info = new AttachmentInfo(UUID.randomUUID(), name, content.getBytes(StandardCharsets.UTF_8).length);
        api.attachmentContent.put(info.id(), content);
        return info;
    }

    /** A dispatched task whose issue and first comment carry the given files. */
    private ClaimedTask taskWith(List<AttachmentInfo> ofIssue, List<AttachmentInfo> ofComment) {
        ClaimedTask base = FakeDaemonApi.task("mock", "With files");
        ClaimedTask task = new ClaimedTask(
                base.taskId(), base.workspaceId(), base.runtimeId(), base.provider(), base.trigger(), base.attempt(), base.agent(),
                new IssueInfo(base.issue().id(), "WEB-12", 12, "With files", "Read them.", ofIssue),
                List.of(new CommentInfo("member", "Ana", "See attached", Instant.parse("2026-11-01T10:00:00Z"), ofComment)),
                null, null);
        return api.dispatched(task);
    }

    private Map<UUID, Local> download(ClaimedTask task) {
        return Attachments.download(api.client(), task, work);
    }

    private String read(Path path) throws IOException {
        return Files.readString(path, StandardCharsets.UTF_8);
    }

    // ---- downloading -------------------------------------------------------------------------------------

    @Test
    void filesOfTheIssueAndOfItsCommentsLandInAFolderPerAttachment() throws IOException {
        AttachmentInfo spec = file("spec.txt", "the spec");
        AttachmentInfo log = file("build.log", "the log");
        ClaimedTask task = taskWith(List.of(spec), List.of(log));

        Map<UUID, Local> result = download(task);

        assertThat(result.get(spec.id()).path()).isEqualTo("attachments/" + spec.id() + "/spec.txt");
        assertThat(result.get(log.id()).path()).isEqualTo("attachments/" + log.id() + "/build.log");
        assertThat(read(work.resolve(result.get(spec.id()).path()))).isEqualTo("the spec");
        assertThat(read(work.resolve(result.get(log.id()).path()))).isEqualTo("the log");
        assertThat(result.values()).allSatisfy(local -> assertThat(local.available()).isTrue());
        assertThat(work.resolve("attachments").resolve(spec.id().toString())).isDirectoryContaining(p -> p.getFileName().toString().equals("spec.txt"));
    }

    @Test
    void aFileListedTwiceIsDownloadedOnce() {
        AttachmentInfo spec = file("spec.txt", "the spec");
        ClaimedTask task = taskWith(List.of(spec), List.of(spec));

        download(task);

        assertThat(api.events).filteredOn(event -> event.equals("download " + spec.id())).hasSize(1);
    }

    @Test
    void aHostileNameCannotLeaveItsFolder() throws IOException {
        AttachmentInfo sneaky = file("../../../outside/pwned.txt", "gotcha");
        AttachmentInfo windows = file("..\\..\\outside\\pwned2.txt", "gotcha");
        ClaimedTask task = taskWith(List.of(sneaky, windows), List.of());

        Map<UUID, Local> result = download(task);

        assertThat(result.get(sneaky.id()).path()).isEqualTo("attachments/" + sneaky.id() + "/pwned.txt");
        assertThat(result.get(windows.id()).path()).isEqualTo("attachments/" + windows.id() + "/pwned2.txt");
        assertThat(outside).isEmptyDirectory();
        assertThat(home.resolve("work").resolve("pwned.txt")).doesNotExist();
    }

    @Test
    void aFileTheServerAnnouncesAsTooLargeIsNotDownloaded() {
        AttachmentInfo huge = new AttachmentInfo(UUID.randomUUID(), "huge.bin", Attachments.MAX_FILE_BYTES + 1);
        api.attachmentContent.put(huge.id(), "x");
        ClaimedTask task = taskWith(List.of(huge), List.of());

        Map<UUID, Local> result = download(task);

        assertThat(result.get(huge.id()).available()).isFalse();
        assertThat(result.get(huge.id()).problem()).contains("10 MB");
        assertThat(api.events).noneMatch(event -> event.startsWith("download"));
    }

    @Test
    void aFileWhoseSizeIsNotWhatTheServerSaidIsRefusedAndLeavesNothing() {
        AttachmentInfo liar = new AttachmentInfo(UUID.randomUUID(), "liar.txt", 3);
        api.attachmentContent.put(liar.id(), "much longer than three bytes");
        ClaimedTask task = taskWith(List.of(liar), List.of());

        Map<UUID, Local> result = download(task);

        assertThat(result.get(liar.id()).available()).isFalse();
        assertThat(work.resolve("attachments").resolve(liar.id().toString())).isEmptyDirectory();
    }

    @Test
    void aDownloadThatFailsMarksOnlyThatFile() throws IOException {
        AttachmentInfo broken = file("broken.txt", "x");
        AttachmentInfo fine = file("fine.txt", "fine");
        api.brokenDownloads.add(broken.id());
        ClaimedTask task = taskWith(List.of(broken, fine), List.of());

        Map<UUID, Local> result = download(task);

        assertThat(result.get(broken.id()).available()).isFalse();
        assertThat(result.get(broken.id()).problem()).isEqualTo("could not be downloaded");
        assertThat(read(work.resolve(result.get(fine.id()).path()))).isEqualTo("fine");
    }

    @Test
    void theClientStopsReadingAtTheLimitAndLeavesNoFile() throws IOException {
        AttachmentInfo info = file("long.txt", "0123456789");
        ClaimedTask task = taskWith(List.of(info), List.of());
        Path target = work.resolve("long.part");

        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> api.client().downloadAttachment(task.taskId(), info.id(), target, 4))
                .isInstanceOf(com.orchestragent.daemon.cli.client.DaemonApiException.class)
                .hasMessageContaining("more than 4 bytes");

        assertThat(target).doesNotExist();
        assertThat(api.client().downloadAttachment(task.taskId(), info.id(), target, 10)).isEqualTo(10);
    }

    @Test
    void aTaskWithoutFilesCreatesNoFolder() {
        ClaimedTask task = taskWith(List.of(), List.of());

        assertThat(download(task)).isEmpty();
        assertThat(work.resolve("attachments")).doesNotExist();
    }

    @Test
    void aRunDownloadsAgainAndReplacesWhatIsThere() throws IOException {
        AttachmentInfo spec = file("spec.txt", "version 1");
        ClaimedTask task = taskWith(List.of(spec), List.of());
        Map<UUID, Local> first = download(task);
        Files.writeString(work.resolve(first.get(spec.id()).path()), "tampered by the agent");

        Map<UUID, Local> second = download(task);

        assertThat(read(work.resolve(second.get(spec.id()).path()))).isEqualTo("version 1");
    }

    // ---- links the agent may have left -------------------------------------------------------------------

    /** A link to a folder, or a junction on Windows where plain links need a privilege; skips the test when neither works. */
    private void linkDirectory(Path link, Path target) throws IOException, InterruptedException {
        try {
            Files.createSymbolicLink(link, target);
            return;
        } catch (IOException | UnsupportedOperationException | SecurityException noPrivilege) {
            // Try a junction below.
        }
        boolean windows = System.getProperty("os.name").toLowerCase().contains("win");
        if (windows) {
            Process process = new ProcessBuilder("cmd", "/c", "mklink", "/J", link.toString(), target.toString())
                    .redirectErrorStream(true).start();
            process.getInputStream().readAllBytes();
            process.waitFor();
        }
        assumeTrue(Files.exists(link, java.nio.file.LinkOption.NOFOLLOW_LINKS), "this machine cannot make links");
    }

    @Test
    void anAttachmentsFolderThatTheAgentTurnedIntoALinkIsNeverWrittenThrough() throws Exception {
        linkDirectory(work.resolve("attachments"), outside);
        AttachmentInfo spec = file("spec.txt", "the spec");
        ClaimedTask task = taskWith(List.of(spec), List.of());

        Map<UUID, Local> result = download(task);

        assertThat(outside).as("nothing was written through the link").isEmptyDirectory();
        assertThat(result.get(spec.id()).available()).isTrue();
        assertThat(read(work.resolve(result.get(spec.id()).path()))).isEqualTo("the spec");
        assertThat(Files.isSymbolicLink(work.resolve("attachments"))).isFalse();
    }

    @Test
    void aFolderOfAnAttachmentThatIsALinkIsNeverWrittenThrough() throws Exception {
        AttachmentInfo spec = file("spec.txt", "the spec");
        Files.createDirectories(work.resolve("attachments"));
        linkDirectory(work.resolve("attachments").resolve(spec.id().toString()), outside);
        ClaimedTask task = taskWith(List.of(spec), List.of());

        download(task);

        assertThat(outside).isEmptyDirectory();
    }

    @Test
    void aFileThatTheAgentReplacedByALinkIsReplacedNotFollowed() throws Exception {
        AttachmentInfo spec = file("spec.txt", "the spec");
        Path secret = Files.writeString(outside.resolve("secret.txt"), "keep me");
        Path folder = Files.createDirectories(work.resolve("attachments").resolve(spec.id().toString()));
        try {
            Files.createSymbolicLink(folder.resolve("spec.txt"), secret);
        } catch (IOException | UnsupportedOperationException noPrivilege) {
            assumeTrue(false, "this machine cannot make links");
        }
        ClaimedTask task = taskWith(List.of(spec), List.of());

        download(task);

        assertThat(read(secret)).isEqualTo("keep me");
        assertThat(Files.isSymbolicLink(folder.resolve("spec.txt"))).isFalse();
        assertThat(read(folder.resolve("spec.txt"))).isEqualTo("the spec");
    }

    // ---- outputs -----------------------------------------------------------------------------------------

    private Path output(String name, String content) throws IOException {
        Path folder = Files.createDirectories(work.resolve("outputs"));
        return Files.writeString(folder.resolve(name), content);
    }

    @Test
    void theOutputsFolderIsCreatedForTheAgent() throws IOException {
        Attachments.prepareOutputs(work);

        assertThat(work.resolve("outputs")).isDirectory();
    }

    @Test
    void plainFilesWrittenDuringTheRunAreTaken() throws IOException {
        Instant start = Instant.now().minusSeconds(5);
        output("b-report.md", "# Report");
        output("a-data.csv", "1,2");

        Attachments.Outputs outputs = Attachments.collectOutputs(work, start);

        assertThat(outputs.files()).extracting(path -> path.getFileName().toString()).containsExactly("a-data.csv", "b-report.md");
        assertThat(outputs.notes()).isEmpty();
    }

    @Test
    void filesLeftByAnEarlierRunAreNotSentAgain() throws IOException {
        Path old = output("old.md", "from before");
        Files.setLastModifiedTime(old, java.nio.file.attribute.FileTime.from(Instant.now().minusSeconds(3600)));
        output("new.md", "from now");

        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).extracting(path -> path.getFileName().toString()).containsExactly("new.md");
        assertThat(outputs.notes()).isEmpty();
    }

    @Test
    void foldersAndEmptyFilesAreLeftOutWithANote() throws IOException {
        output("good.md", "ok");
        output("empty.md", "");
        Files.createDirectories(work.resolve("outputs").resolve("sub"));

        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).extracting(path -> path.getFileName().toString()).containsExactly("good.md");
        assertThat(outputs.notes()).anyMatch(note -> note.contains("empty.md") && note.contains("empty"));
        assertThat(outputs.notes()).anyMatch(note -> note.contains("sub") && note.contains("not a plain file"));
    }

    @Test
    void aLinkToAnotherFileIsNeverTakenSoAnAgentCannotHandOverASecret() throws IOException {
        Path secret = Files.writeString(outside.resolve("id_rsa"), "PRIVATE KEY");
        Files.createDirectories(work.resolve("outputs"));
        try {
            Files.createSymbolicLink(work.resolve("outputs").resolve("innocent.txt"), secret);
        } catch (IOException | UnsupportedOperationException noPrivilege) {
            assumeTrue(false, "this machine cannot make links");
        }
        output("real.txt", "fine");

        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).extracting(path -> path.getFileName().toString()).containsExactly("real.txt");
        assertThat(outputs.notes()).anyMatch(note -> note.contains("innocent.txt"));
    }

    @Test
    void aLinkedFolderInsideOutputsIsNotWalkedInto() throws Exception {
        Files.writeString(outside.resolve("id_rsa"), "PRIVATE KEY");
        Files.createDirectories(work.resolve("outputs"));
        linkDirectory(work.resolve("outputs").resolve("docs"), outside);
        output("real.txt", "fine");

        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).extracting(path -> path.getFileName().toString()).containsExactly("real.txt");
        assertThat(outputs.notes()).anyMatch(note -> note.contains("docs"));
    }

    @Test
    void anOutputsFolderThatIsALinkYieldsNothingAndIsReplacedByARealFolder() throws Exception {
        Files.writeString(outside.resolve("secret.txt"), "keep me");
        linkDirectory(work.resolve("outputs"), outside);

        assertThat(Attachments.collectOutputs(work, Instant.now().minusSeconds(60)).files()).isEmpty();

        Attachments.prepareOutputs(work);
        assertThat(Files.isSymbolicLink(work.resolve("outputs"))).isFalse();
        assertThat(work.resolve("outputs")).isEmptyDirectory();
        assertThat(outside.resolve("secret.txt")).exists();
    }

    @Test
    void atMostTenFilesAreTakenAndTheRestAreNamed() throws IOException {
        for (int i = 0; i < 12; i++) {
            output(String.format("f%02d.txt", i), "x");
        }

        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).hasSize(Attachments.MAX_OUTPUT_FILES);
        assertThat(outputs.notes()).hasSize(2).anyMatch(note -> note.contains("f10.txt")).anyMatch(note -> note.contains("f11.txt"));
    }

    @Test
    void aTooLargeFileIsLeftOutWithANote() throws IOException {
        Path folder = Files.createDirectories(work.resolve("outputs"));
        try (var channel = java.nio.channels.FileChannel.open(folder.resolve("big.bin"),
                java.nio.file.StandardOpenOption.CREATE, java.nio.file.StandardOpenOption.WRITE)) {
            channel.position(Attachments.MAX_FILE_BYTES);
            channel.write(java.nio.ByteBuffer.wrap(new byte[] {1}));
        }

        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).isEmpty();
        assertThat(outputs.notes()).singleElement().asString().contains("big.bin").contains("10 MB");
    }

    @Test
    void withoutAnOutputsFolderThereIsNothing() {
        Attachments.Outputs outputs = Attachments.collectOutputs(work, Instant.now().minusSeconds(60));

        assertThat(outputs.files()).isEmpty();
        assertThat(outputs.notes()).isEmpty();
    }
}
