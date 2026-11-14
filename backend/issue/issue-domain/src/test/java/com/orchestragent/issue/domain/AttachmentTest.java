package com.orchestragent.issue.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class AttachmentTest {

    private static final Instant NOW = Instant.parse("2026-01-01T10:00:00Z");
    private final UUID workspace = UUID.randomUUID();
    private final IssueId issue = IssueId.generate();

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "report.pdf|report.pdf",
            "  report.pdf  |report.pdf",
            "../../etc/passwd|passwd",
            "C:\\Users\\me\\secret.txt|secret.txt",
            "a/b\\c/d.png|d.png",
            "báo cáo.pdf|báo cáo.pdf",
    })
    void aFileNameIsReducedToItsLastPart(String raw, String expected) {
        assertThat(Attachment.validName(raw)).isEqualTo(expected);
    }

    @Test
    void controlAndDirectionCharactersAreDroppedSoANameCannotLieAboutItsExtension() {
        // U+202E (right-to-left override) makes "annexe\u202Egpj.exe" display as "annexeexe.jpg".
        assertThat(Attachment.validName("annexe\u202Egpj.exe")).isEqualTo("annexegpj.exe");
        assertThat(Attachment.validName("a\r\nb\u0000c.txt")).isEqualTo("abc.txt");
        assertThat(Attachment.validName("x\u2066y\u2069.txt")).isEqualTo("xy.txt");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", ".", "..", "dir/", "dir\\", "\u202E"})
    void aNameWithNothingLeftIsRefused(String raw) {
        assertThatThrownBy(() -> Attachment.validName(raw))
                .isInstanceOf(ValidationException.class)
                .extracting("code").isEqualTo("attachment.invalid_name");
    }

    @Test
    void aNullNameIsRefused() {
        assertThatThrownBy(() -> Attachment.validName(null)).isInstanceOf(ValidationException.class);
    }

    @Test
    void aNameOf255CharactersPassesAndOf256DoesNot() {
        assertThat(Attachment.validName("a".repeat(255))).hasSize(255);
        assertThatThrownBy(() -> Attachment.validName("a".repeat(256)))
                .isInstanceOf(ValidationException.class)
                .extracting("code").isEqualTo("attachment.invalid_name");
    }

    @Test
    void theSizeMustBeBetweenOneByteAndTenMegabytes() {
        assertThat(Attachment.validSize(1)).isEqualTo(1);
        assertThat(Attachment.validSize(Attachment.MAX_BYTES)).isEqualTo(Attachment.MAX_BYTES);
        assertThatThrownBy(() -> Attachment.validSize(0)).extracting("code").isEqualTo("attachment.empty");
        assertThatThrownBy(() -> Attachment.validSize(-5)).extracting("code").isEqualTo("attachment.empty");
        assertThatThrownBy(() -> Attachment.validSize(Attachment.MAX_BYTES + 1)).extracting("code").isEqualTo("attachment.too_large");
    }

    @Test
    void aFileOfTheIssueIsVisibleAndHasNoComment() {
        Attachment file = Attachment.forIssue(workspace, issue, Actor.member(UUID.randomUUID()), "a.txt", 10, NOW);

        assertThat(file.isStaged()).isFalse();
        assertThat(file.commentId()).isNull();
        assertThat(file.fileName()).isEqualTo("a.txt");
    }

    @Test
    void aStagedFileBelongsToNoCommentUntilOneTakesIt() {
        Attachment file = Attachment.stagedForComment(workspace, issue, UUID.randomUUID(), "a.txt", 10, NOW);
        CommentId comment = CommentId.generate();

        assertThat(file.isStaged()).isTrue();
        file.attachTo(comment);

        assertThat(file.isStaged()).isFalse();
        assertThat(file.commentId()).isEqualTo(comment);
    }

    @Test
    void aFileThatIsAlreadyAttachedCannotBeTakenAgain() {
        Attachment file = Attachment.stagedForComment(workspace, issue, UUID.randomUUID(), "a.txt", 10, NOW);
        file.attachTo(CommentId.generate());

        assertThatThrownBy(() -> file.attachTo(CommentId.generate())).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void onlyAnAgentsFileHasATask() {
        UUID task = UUID.randomUUID();
        Attachment made = Attachment.stagedForTask(workspace, issue, UUID.randomUUID(), task, "out.md", 10, NOW);

        assertThat(made.taskId()).isEqualTo(task);
        assertThat(made.uploader().type()).isEqualTo(ActorType.AGENT);
        assertThatThrownBy(() -> new Attachment(
                        AttachmentId.generate(), workspace, issue, null, Actor.member(UUID.randomUUID()), task, "a", 1, true, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aStagedFileExpiresAfterADayButAnAttachedOneNever() {
        Attachment staged = Attachment.stagedForComment(workspace, issue, UUID.randomUUID(), "a.txt", 10, NOW);
        Attachment attached = Attachment.forIssue(workspace, issue, Actor.member(UUID.randomUUID()), "b.txt", 10, NOW);

        assertThat(staged.isExpired(NOW.plus(Attachment.STAGED_LIFETIME))).isFalse();
        assertThat(staged.isExpired(NOW.plus(Attachment.STAGED_LIFETIME).plusSeconds(1))).isTrue();
        assertThat(attached.isExpired(NOW.plus(Attachment.STAGED_LIFETIME).plusSeconds(1))).isFalse();
    }
}
