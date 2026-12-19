package com.orchestragent.domain.issue.enums;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Arrays;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;

/** The codes of the API and the database. */
class IssueEnumsTest {

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void nineColours() {
        assertThat(Arrays.stream(StatusColor.values()).map(StatusColor::code)).containsExactly("grey", "blue", "green",
                "yellow", "red", "purple", "orange", "teal", "pink");
        assertThat(StatusColor.of("teal")).isEqualTo(StatusColor.TEAL);
        failsWith("status.invalid_color", () -> StatusColor.of("magenta"));
        failsWith("status.invalid_color", () -> StatusColor.of(null));
    }

    @Test
    void threeCategoriesInTheOrderOfTheBoard() {
        assertThat(Arrays.stream(StatusCategory.values()).map(StatusCategory::code)).containsExactly("todo",
                "in_progress", "done");
        assertThat(StatusCategory.of("in_progress")).isEqualTo(StatusCategory.IN_PROGRESS);
        failsWith("status.invalid_category", () -> StatusCategory.of("IN_PROGRESS"));
    }

    @Test
    void twoDirections() {
        assertThat(MoveDirection.of("up")).isEqualTo(MoveDirection.UP);
        assertThat(MoveDirection.of("down")).isEqualTo(MoveDirection.DOWN);
        failsWith("status.invalid_direction", () -> MoveDirection.of("left"));
    }

    @Test
    void fivePrioritiesTheMostUrgentFirst() {
        assertThat(Arrays.stream(Priority.values()).map(Priority::code)).containsExactly("urgent", "high", "medium",
                "low", "none");
        assertThat(Priority.of("high")).isEqualTo(Priority.HIGH);
        failsWith("issue.invalid_priority", () -> Priority.of("HIGH"));
        failsWith("issue.invalid_priority", () -> Priority.of(null));
    }
}
