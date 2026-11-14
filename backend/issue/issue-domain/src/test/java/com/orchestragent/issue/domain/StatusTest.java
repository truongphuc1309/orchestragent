package com.orchestragent.issue.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StatusTest {

    private static final Instant T0 = Instant.parse("2026-01-01T10:00:00Z");
    private static final Instant T1 = Instant.parse("2026-01-01T11:00:00Z");

    private final UUID workspaceId = UUID.randomUUID();

    private Status newStatus() {
        return Status.create(workspaceId, "Review", StatusColor.PURPLE, StatusCategory.IN_PROGRESS, 2, T0);
    }

    // ---- creation and validation -------------------------------------------------------------------------

    @Test
    void aNewStatusKeepsWhatItWasGiven() {
        Status status = newStatus();

        assertThat(status.workspaceId()).isEqualTo(workspaceId);
        assertThat(status.name()).isEqualTo("Review");
        assertThat(status.color()).isEqualTo(StatusColor.PURPLE);
        assertThat(status.category()).isEqualTo(StatusCategory.IN_PROGRESS);
        assertThat(status.position()).isEqualTo(2);
        assertThat(status.createdAt()).isEqualTo(T0);
        assertThat(status.updatedAt()).isEqualTo(T0);
    }

    @Test
    void aWorkspaceStartsWithToDoInProgressAndDone() {
        List<Status> defaults = Status.defaults(workspaceId, T0);

        assertThat(defaults).extracting(Status::name).containsExactly("To do", "In Progress", "Done");
        assertThat(defaults).extracting(Status::category)
                .containsExactly(StatusCategory.TODO, StatusCategory.IN_PROGRESS, StatusCategory.DONE);
        assertThat(defaults).extracting(Status::position).containsExactly(1, 2, 3);
        assertThat(defaults).extracting(Status::workspaceId).containsOnly(workspaceId);
    }

    @Test
    void theNameIsTrimmed() {
        assertThat(Status.validName("  QA  ")).isEqualTo("QA");
    }

    @Test
    void rejectsABlankOrTooLongName() {
        assertThatThrownBy(() -> Status.validName("   ")).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> Status.validName(null)).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> Status.validName("x".repeat(31)))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("status.invalid_name");
        assertThat(Status.validName("x".repeat(30))).hasSize(30);
    }

    @Test
    void rejectsANameWithALineBreak() {
        assertThatThrownBy(() -> Status.validName("first\nsecond")).isInstanceOf(ValidationException.class);
    }

    // ---- editing -----------------------------------------------------------------------------------------

    @Test
    void renamingReportsRealChangesOnly() {
        Status status = newStatus();

        assertThat(status.rename("  Review  ", T1)).isFalse();
        assertThat(status.updatedAt()).isEqualTo(T0);
        assertThat(status.rename("Code review", T1)).isTrue();
        assertThat(status.name()).isEqualTo("Code review");
        assertThat(status.updatedAt()).isEqualTo(T1);
    }

    @Test
    void anInvalidRenameLeavesTheStatusUntouched() {
        Status status = newStatus();

        assertThatThrownBy(() -> status.rename("", T1)).isInstanceOf(ValidationException.class);

        assertThat(status.name()).isEqualTo("Review");
        assertThat(status.updatedAt()).isEqualTo(T0);
    }

    @Test
    void recolouringReportsRealChangesOnly() {
        Status status = newStatus();

        assertThat(status.recolor(StatusColor.PURPLE, T1)).isFalse();
        assertThat(status.recolor(StatusColor.RED, T1)).isTrue();
        assertThat(status.color()).isEqualTo(StatusColor.RED);
        assertThat(status.updatedAt()).isEqualTo(T1);
    }

    @Test
    void changingTheCategoryReportsRealChangesOnly() {
        Status status = newStatus();

        assertThat(status.changeCategory(StatusCategory.IN_PROGRESS, T1)).isFalse();
        assertThat(status.changeCategory(StatusCategory.DONE, T1)).isTrue();
        assertThat(status.category()).isEqualTo(StatusCategory.DONE);
    }

    @Test
    void placingReportsRealChangesOnly() {
        Status status = newStatus();

        assertThat(status.placeAt(2, T1)).isFalse();
        assertThat(status.placeAt(1, T1)).isTrue();
        assertThat(status.position()).isEqualTo(1);
    }

    // ---- codes -------------------------------------------------------------------------------------------

    @Test
    void categoryAndColourCodesRoundTripThroughLowerCaseNames() {
        for (StatusCategory category : StatusCategory.values()) {
            assertThat(StatusCategory.fromCode(category.code())).isEqualTo(category);
        }
        for (StatusColor color : StatusColor.values()) {
            assertThat(StatusColor.fromCode(color.code())).isEqualTo(color);
        }
        assertThat(StatusCategory.IN_PROGRESS.code()).isEqualTo("in_progress");
        assertThat(StatusCategory.fromCode(" Done ")).isEqualTo(StatusCategory.DONE);
        assertThat(StatusColor.fromCode(" Teal ")).isEqualTo(StatusColor.TEAL);
    }

    @Test
    void unknownCodesAreValidationErrors() {
        assertThatThrownBy(() -> StatusCategory.fromCode("blocked"))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("status.invalid_category");
        assertThatThrownBy(() -> StatusCategory.fromCode(null)).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> StatusColor.fromCode("#ff0000"))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("status.invalid_color");
    }

    @Test
    void onlyTheDoneCategoryIsClosed() {
        for (StatusCategory category : StatusCategory.values()) {
            assertThat(category.isClosed()).isEqualTo(category == StatusCategory.DONE);
        }
    }
}
