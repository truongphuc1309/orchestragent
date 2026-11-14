package com.orchestragent.issue.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.identity.contract.UserView;
import com.orchestragent.issue.application.Fakes.FakeAccess;
import com.orchestragent.issue.application.Fakes.FakeAgents;
import com.orchestragent.issue.application.Fakes.FakeUsers;
import com.orchestragent.issue.application.Fakes.InMemoryAttachmentStorage;
import com.orchestragent.issue.application.Fakes.InMemoryAttachments;
import com.orchestragent.issue.application.Fakes.InMemoryComments;
import com.orchestragent.issue.application.Fakes.InMemoryIssues;
import com.orchestragent.issue.application.Fakes.InMemoryNumbers;
import com.orchestragent.issue.application.Fakes.InMemoryProjects;
import com.orchestragent.issue.application.IssueService.CreateIssue;
import com.orchestragent.issue.application.Views.AttachmentView;
import com.orchestragent.issue.application.Views.CommentView;
import com.orchestragent.issue.application.Views.IssueView;
import com.orchestragent.issue.contract.AttachmentContent;
import com.orchestragent.issue.contract.AttachmentDetails;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** The rules of files on issues and comments, with in-memory ports: who may see and change a file, and the limits. */
class AttachmentServiceTest {

    private final InMemoryIssues issues = new InMemoryIssues();
    private final InMemoryProjects projects = new InMemoryProjects();
    private final InMemoryComments comments = new InMemoryComments();
    private final InMemoryAttachments attachments = new InMemoryAttachments();
    private final InMemoryAttachmentStorage storage = new InMemoryAttachmentStorage();
    private final FakeAccess access = new FakeAccess();
    private final FakeUsers users = new FakeUsers();
    private final FakeAgents agents = new FakeAgents();
    private final List<Object> published = new ArrayList<>();
    private final IssueEvents events = new IssueEvents(published::add, Fakes.clock());
    private final ActorNames names = new ActorNames(users, agents);
    private final AttachmentViews views = new AttachmentViews(names);
    private final AttachmentFiles files = new AttachmentFiles(attachments, storage);
    private final AttachmentLinker linker = new AttachmentLinker(attachments);
    private final IssueService issueService = new IssueService(
            issues, projects, new InMemoryNumbers(projects), access, agents, names,
            new Workflow(new Fakes.InMemoryStatuses(), Fakes.clock()), events, Fakes.clock());
    private final CommentService commentService =
            new CommentService(comments, issues, access, names, events, Fakes.clock(), attachments, linker, views);
    private final AttachmentService service =
            new AttachmentService(attachments, files, storage, views, issues, access, events, Fakes.clock());
    private final AttachmentDirectoryService directory =
            new AttachmentDirectoryService(attachments, files, issues, Fakes.clock());

    private final UserView mia = users.add("Mia");
    private final UserView max = users.add("Max");
    private final UserView admin = users.add("Ada");
    private final UserView outsider = users.add("Otto");
    private final UUID workspace = UUID.randomUUID();
    private final UUID otherWorkspace = UUID.randomUUID();
    private final IssueView issue;

    {
        access.join(workspace, mia.id(), WorkspaceRole.MEMBER);
        access.join(workspace, max.id(), WorkspaceRole.MEMBER);
        access.join(workspace, admin.id(), WorkspaceRole.ADMIN);
        access.join(otherWorkspace, outsider.id(), WorkspaceRole.OWNER);
        issue = newIssue("Fix");
        published.clear();
    }

    private IssueView newIssue(String title) {
        return issueService.create(
                mia.id(), workspace, new CreateIssue(projects.defaultIn(workspace), title, null, null, null, null));
    }

    private static InputStream bytes(String text) {
        return new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8));
    }

    private AttachmentView upload(UUID by, String name, String content) {
        return service.addToIssue(by, workspace, issue.id(), name, content.length(), bytes(content));
    }

    private AttachmentView stage(UUID by, UUID forIssue, String name, String content) {
        return service.stageForComment(by, workspace, forIssue, name, content.length(), bytes(content));
    }

    private static String read(AttachmentContent content) throws IOException {
        try (content) {
            return new String(content.stream().readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    // ---- files of the issue ------------------------------------------------------------------------------

    @Test
    void aMemberUploadsAFileToTheIssueAndEveryoneInTheWorkspaceCanReadIt() throws IOException {
        AttachmentView added = upload(mia.id(), "notes.txt", "hello");

        assertThat(added.fileName()).isEqualTo("notes.txt");
        assertThat(added.sizeBytes()).isEqualTo(5);
        assertThat(added.uploader().name()).isEqualTo("Mia");
        assertThat(service.list(max.id(), workspace, issue.id())).extracting(AttachmentView::id).containsExactly(added.id());
        assertThat(read(service.open(max.id(), workspace, issue.id(), added.id()))).isEqualTo("hello");
    }

    @Test
    void theNameIsCleanedAndNeverBecomesAPath() {
        AttachmentView added = upload(mia.id(), "../../etc/passwd", "x");

        assertThat(added.fileName()).isEqualTo("passwd");
        assertThat(storage.objects.keySet()).allSatisfy(key -> assertThat(key).doesNotContain("passwd").doesNotContain(".."));
    }

    @Test
    void anOutsiderCannotUploadListOpenOrDeleteAndSeesNothingOfTheIssue() {
        AttachmentView added = upload(mia.id(), "a.txt", "x");

        assertThatThrownBy(() -> service.addToIssue(outsider.id(), workspace, issue.id(), "b.txt", 1, bytes("y")))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.list(outsider.id(), workspace, issue.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.open(outsider.id(), workspace, issue.id(), added.id()))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.delete(outsider.id(), workspace, issue.id(), added.id()))
                .isInstanceOf(NotFoundException.class);
        assertThat(storage.objects).hasSize(1);
    }

    @Test
    void aFileOfAnotherIssueIsNotFoundThroughThisOne() {
        IssueView other = newIssue("Other");
        AttachmentView added = service.addToIssue(mia.id(), workspace, other.id(), "a.txt", 1, bytes("x"));

        assertThatThrownBy(() -> service.open(mia.id(), workspace, issue.id(), added.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.delete(mia.id(), workspace, issue.id(), added.id())).isInstanceOf(NotFoundException.class);
        assertThat(directory.open(workspace, issue.id(), added.id())).isEmpty();
    }

    @Test
    void anEmptyFileAndATooLargeFileAreRefusedAndLeaveNothingBehind() {
        assertThatThrownBy(() -> service.addToIssue(mia.id(), workspace, issue.id(), "a.txt", 0, bytes("")))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("attachment.empty");
        assertThatThrownBy(() -> service.addToIssue(
                        mia.id(), workspace, issue.id(), "a.txt", Attachment.MAX_BYTES + 1, bytes("x")))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("attachment.too_large");

        assertThat(storage.objects).isEmpty();
        assertThat(attachments.stored).isEmpty();
    }

    @Test
    void anIssueHoldsAtMostOneHundredFilesStagedOnesIncluded() {
        for (int i = 0; i < Attachment.MAX_PER_ISSUE - 1; i++) {
            upload(mia.id(), "f" + i + ".txt", "x");
        }
        stage(mia.id(), issue.id(), "last.txt", "x");

        assertThatThrownBy(() -> upload(max.id(), "one-too-many.txt", "x"))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("attachment.too_many");
        assertThat(storage.objects).hasSize(Attachment.MAX_PER_ISSUE);
    }

    @Test
    void whenTheRowCannotBeSavedTheFileIsRemovedAgain() {
        InMemoryAttachments broken = new InMemoryAttachments() {
            @Override
            public void save(Attachment attachment) {
                throw new IllegalStateException("The database is down");
            }
        };
        AttachmentService failing = new AttachmentService(
                broken, new AttachmentFiles(broken, storage), storage, views, issues, access, events, Fakes.clock());

        assertThatThrownBy(() -> failing.addToIssue(mia.id(), workspace, issue.id(), "a.txt", 1, bytes("x")))
                .isInstanceOf(IllegalStateException.class);

        assertThat(storage.objects).as("no file without a row").isEmpty();
    }

    @Test
    void whenTheStoreIsDownNoRowIsWritten() {
        storage.failing = true;

        assertThatThrownBy(() -> upload(mia.id(), "a.txt", "x")).isInstanceOf(IllegalStateException.class);

        assertThat(attachments.stored).isEmpty();
    }

    @Test
    void uploadingToTheIssueTellsOthersThatTheAttachmentsChanged() {
        upload(mia.id(), "a.txt", "x");

        assertThat(published).singleElement().satisfies(event -> {
            assertThat(event).isInstanceOf(com.orchestragent.issue.contract.IssueUpdated.class);
            assertThat(((com.orchestragent.issue.contract.IssueUpdated) event).changedFields()).containsExactly("attachments");
        });
    }

    // ---- deleting ----------------------------------------------------------------------------------------

    @Test
    void theUploaderAnAdminAndNobodyElseCanDeleteAFile() {
        AttachmentView first = upload(mia.id(), "a.txt", "x");
        AttachmentView second = upload(mia.id(), "b.txt", "y");

        assertThatThrownBy(() -> service.delete(max.id(), workspace, issue.id(), first.id()))
                .isInstanceOf(ForbiddenException.class).extracting("code").isEqualTo("attachment.delete_forbidden");
        assertThat(storage.objects).hasSize(2);

        service.delete(mia.id(), workspace, issue.id(), first.id());
        service.delete(admin.id(), workspace, issue.id(), second.id());

        assertThat(attachments.stored).isEmpty();
        assertThat(storage.objects).as("the files are removed from the store too").isEmpty();
    }

    // ---- staged files and comments -----------------------------------------------------------------------

    @Test
    void aStagedFileIsSeenAndDeletedByItsUploaderAlone() {
        AttachmentView staged = stage(mia.id(), issue.id(), "draft.txt", "x");

        assertThat(service.list(mia.id(), workspace, issue.id())).isEmpty();
        assertThatThrownBy(() -> service.open(mia.id(), workspace, issue.id(), staged.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.delete(max.id(), workspace, issue.id(), staged.id()))
                .as("not even an admin may touch someone's draft")
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.delete(admin.id(), workspace, issue.id(), staged.id()))
                .isInstanceOf(NotFoundException.class);

        service.delete(mia.id(), workspace, issue.id(), staged.id());
        assertThat(storage.objects).isEmpty();
    }

    @Test
    void aCommentCarriesTheStagedFilesOfItsWriterAndTheyBecomeVisible() throws IOException {
        AttachmentView one = stage(mia.id(), issue.id(), "a.txt", "aaa");
        AttachmentView two = stage(mia.id(), issue.id(), "b.txt", "bb");
        published.clear();

        CommentView comment = commentService.add(mia.id(), workspace, issue.id(), "See files", List.of(one.id(), two.id()));

        assertThat(comment.attachments()).extracting(AttachmentView::fileName).containsExactlyInAnyOrder("a.txt", "b.txt");
        List<CommentView> listed = commentService.list(max.id(), workspace, issue.id());
        assertThat(listed).singleElement().satisfies(c -> assertThat(c.attachments()).hasSize(2));
        assertThat(read(service.open(max.id(), workspace, issue.id(), one.id()))).isEqualTo("aaa");
        assertThat(service.list(max.id(), workspace, issue.id())).as("files of comments are not files of the issue").isEmpty();
        assertThat(published).hasSize(1);
    }

    @Test
    void aCommentCannotTakeSomeoneElsesStagedFile() {
        AttachmentView theirs = stage(max.id(), issue.id(), "theirs.txt", "x");

        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "Mine now", List.of(theirs.id())))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("attachment.invalid_ids");

        assertThat(comments.stored).isEmpty();
        assertThat(attachments.stored.get(new AttachmentId(theirs.id())).isStaged()).isTrue();
    }

    @Test
    void aCommentCannotTakeUnknownRepeatedOrAlreadyUsedFiles() {
        AttachmentView mine = stage(mia.id(), issue.id(), "a.txt", "x");

        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "c", List.of(UUID.randomUUID())))
                .extracting("code").isEqualTo("attachment.invalid_ids");
        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "c", List.of(mine.id(), mine.id())))
                .extracting("code").isEqualTo("attachment.invalid_ids");

        commentService.add(mia.id(), workspace, issue.id(), "first", List.of(mine.id()));
        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "again", List.of(mine.id())))
                .as("a file belongs to one comment")
                .extracting("code").isEqualTo("attachment.invalid_ids");
        assertThat(comments.stored).hasSize(1);
    }

    @Test
    void aCommentCannotTakeAFileStagedOnAnotherIssueOrAFileOfTheIssue() {
        IssueView other = newIssue("Other");
        AttachmentView elsewhere = stage(mia.id(), other.id(), "a.txt", "x");
        AttachmentView ofTheIssue = upload(mia.id(), "b.txt", "y");

        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "c", List.of(elsewhere.id())))
                .extracting("code").isEqualTo("attachment.invalid_ids");
        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "c", List.of(ofTheIssue.id())))
                .extracting("code").isEqualTo("attachment.invalid_ids");
    }

    @Test
    void aCommentCarriesAtMostTenFiles() {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < Attachment.MAX_PER_COMMENT + 1; i++) {
            ids.add(stage(mia.id(), issue.id(), "f" + i + ".txt", "x").id());
        }

        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "c", ids))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("attachment.too_many");
        assertThat(commentService.add(mia.id(), workspace, issue.id(), "c", ids.subList(0, Attachment.MAX_PER_COMMENT))
                        .attachments())
                .hasSize(Attachment.MAX_PER_COMMENT);
    }

    @Test
    void aBadCommentLeavesTheStagedFilesStaged() {
        AttachmentView mine = stage(mia.id(), issue.id(), "a.txt", "x");

        assertThatThrownBy(() -> commentService.add(mia.id(), workspace, issue.id(), "   ", List.of(mine.id())))
                .isInstanceOf(ValidationException.class);

        assertThat(attachments.stored.get(new AttachmentId(mine.id())).isStaged()).isTrue();
        commentService.add(mia.id(), workspace, issue.id(), "Now it is fine", List.of(mine.id()));
    }

    // ---- housekeeping ------------------------------------------------------------------------------------

    @Test
    void staleStagedFilesAreDeletedWithTheirObjectsButFreshAndAttachedOnesStay() {
        AttachmentView stale = stage(mia.id(), issue.id(), "stale.txt", "x");
        AttachmentView attached = upload(mia.id(), "kept.txt", "y");
        Instant later = Fakes.clock().instant().plus(Attachment.STAGED_LIFETIME).plusSeconds(60);
        Clock inADay = Clock.fixed(later, ZoneOffset.UTC);
        AttachmentService afterADay = new AttachmentService(
                attachments, files, storage, views, issues, access, events, inADay);
        AttachmentView fresh = new AttachmentService(attachments, files, storage, views, issues, access, events, inADay)
                .stageForComment(mia.id(), workspace, issue.id(), "fresh.txt", 1, bytes("z"));

        assertThat(afterADay.deleteExpiredStaged()).isEqualTo(1);

        assertThat(attachments.stored.keySet()).extracting(AttachmentId::value)
                .containsExactlyInAnyOrder(attached.id(), fresh.id())
                .doesNotContain(stale.id());
        assertThat(storage.objects).hasSize(2);
    }

    @Test
    void deletingAnIssueRemovesItsFilesFromTheStoreAndRetriesWhenTheStoreIsDown() {
        upload(mia.id(), "a.txt", "x");
        stage(mia.id(), issue.id(), "b.txt", "y");
        IssueView other = newIssue("Other");
        service.addToIssue(mia.id(), workspace, other.id(), "c.txt", 1, bytes("z"));
        storage.failing = true;

        assertThatThrownBy(() -> service.issueDeleted(issue.id())).isInstanceOf(IllegalStateException.class);
        storage.failing = false;
        service.issueDeleted(issue.id());

        assertThat(storage.objects.keySet()).singleElement().asString().startsWith(other.id() + "/");
    }

    // ---- what the agent context sees ---------------------------------------------------------------------

    @Test
    void theDirectoryListsOnlyVisibleFilesWithTheirComments() {
        AttachmentView ofIssue = upload(mia.id(), "issue.txt", "x");
        AttachmentView staged = stage(mia.id(), issue.id(), "draft.txt", "y");
        AttachmentView carried = stage(mia.id(), issue.id(), "comment.txt", "z");
        CommentView comment = commentService.add(mia.id(), workspace, issue.id(), "c", List.of(carried.id()));

        List<AttachmentDetails> listed = directory.list(workspace, issue.id());

        assertThat(listed).extracting(AttachmentDetails::id).containsExactlyInAnyOrder(ofIssue.id(), carried.id())
                .doesNotContain(staged.id());
        assertThat(listed).filteredOn(d -> d.id().equals(carried.id())).singleElement()
                .satisfies(d -> assertThat(d.commentId()).isEqualTo(comment.id()));
        assertThat(listed).filteredOn(d -> d.id().equals(ofIssue.id())).singleElement()
                .satisfies(d -> assertThat(d.commentId()).isNull());
        assertThat(directory.list(otherWorkspace, issue.id())).as("another workspace sees nothing").isEmpty();
    }

    @Test
    void theDirectoryNeverOpensAStagedFileOrAFileOfAnotherWorkspace() {
        AttachmentView staged = stage(mia.id(), issue.id(), "draft.txt", "y");
        AttachmentView visible = upload(mia.id(), "a.txt", "x");

        assertThat(directory.open(workspace, issue.id(), staged.id())).isEmpty();
        assertThat(directory.open(otherWorkspace, issue.id(), visible.id())).isEmpty();
        assertThat(directory.open(workspace, issue.id(), visible.id())).isPresent().get().satisfies(content -> {
            try {
                content.close();
            } catch (IOException e) {
                throw new AssertionError(e);
            }
        });
    }

    @Test
    void anAgentStagesAtMostTenFilesPerTaskAndTheyStayHiddenUntilTheResultComment() {
        UUID agent = UUID.randomUUID();
        UUID task = UUID.randomUUID();
        for (int i = 0; i < Attachment.MAX_PER_TASK; i++) {
            directory.stageForTask(workspace, issue.id(), agent, task, "f" + i + ".md", 1, bytes("x"));
        }

        assertThatThrownBy(() -> directory.stageForTask(workspace, issue.id(), agent, task, "more.md", 1, bytes("x")))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("attachment.too_many");
        assertThat(directory.stageForTask(
                        workspace, issue.id(), agent, UUID.randomUUID(), "other-task.md", 1, bytes("x")))
                .as("the limit is per task")
                .isNotNull();
        assertThat(directory.list(workspace, issue.id())).isEmpty();
        assertThat(service.list(mia.id(), workspace, issue.id())).isEmpty();
    }

    @Test
    void anAgentCannotStageForAnIssueOfAnotherWorkspaceOrAnOversizedFile() {
        UUID agent = UUID.randomUUID();
        UUID task = UUID.randomUUID();

        assertThatThrownBy(() -> directory.stageForTask(otherWorkspace, issue.id(), agent, task, "a.md", 1, bytes("x")))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> directory.stageForTask(
                        workspace, issue.id(), agent, task, "a.md", Attachment.MAX_BYTES + 1, bytes("x")))
                .isInstanceOf(ValidationException.class);
        assertThat(storage.objects).isEmpty();
        assertThat(attachments.stored).isEmpty();
    }
}
