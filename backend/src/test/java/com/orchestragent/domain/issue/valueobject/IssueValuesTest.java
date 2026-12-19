package com.orchestragent.domain.issue.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The limits of names, keys and descriptions, at their edges. */
class IssueValuesTest {

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void namesAreTrimmedAndLimited() {
        assertThat(new ProjectName("  Web site ").value()).isEqualTo("Web site");
        assertThat(new ProjectName("a").value()).hasSize(1);
        assertThat(new ProjectName("a".repeat(80)).value()).hasSize(80);
        assertThat(new StatusName("a".repeat(30)).value()).hasSize(30);
        for (String bad : new String[] {null, "", "  ", "a".repeat(81), "two\nlines", "bell" + (char) 7 + "x"}) {
            failsWith("project.invalid_name", () -> new ProjectName(bad));
        }
        for (String bad : new String[] {null, "", " ", "a".repeat(31), "two\nlines"}) {
            failsWith("status.invalid_name", () -> new StatusName(bad));
        }
    }

    @Test
    void statusNamesAreComparedIgnoringCase() {
        assertThat(new StatusName("Code review").sameAs(new StatusName("CODE REVIEW"))).isTrue();
        assertThat(new StatusName("Code review").sameAs(new StatusName("Code reviews"))).isFalse();
    }

    @Test
    void descriptionsMayBeEmptyOrSpanLines() {
        assertThat(new ProjectDescription(null).value()).isEmpty();
        assertThat(new ProjectDescription("one\r\n\ttwo").value()).isEqualTo("one\r\n\ttwo");
        assertThat(new ProjectDescription("a".repeat(2_000)).value()).hasSize(2_000);
        failsWith("project.invalid_description", () -> new ProjectDescription("a".repeat(2_001)));
        failsWith("project.invalid_description", () -> new ProjectDescription("a" + (char) 0 + "b"));
    }

    @Test
    void keysAreKeptInUpperCase() {
        assertThat(new ProjectKey(" web ").value()).isEqualTo("WEB");
        assertThat(new ProjectKey("ab").value()).isEqualTo("AB");
        assertThat(new ProjectKey("ABCDEFGHIJ").value()).hasSize(10);
        assertThat(ProjectKey.inAddress("web")).isEqualTo(new ProjectKey("WEB"));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "A", "ABCDEFGHIJK", "W1", "WE B", "W-B", "ÉTÉ"})
    void otherShapesAreNoKeysAndNameNoProject(String text) {
        failsWith("project.invalid_key", () -> new ProjectKey(text));
        failsWith("project.not_found", () -> ProjectKey.inAddress(text));
    }

    @Test
    void titlesAreOneLineOfUpToTwoHundredCharacters() {
        assertThat(new IssueTitle("  Document pagination ").value()).isEqualTo("Document pagination");
        assertThat(new IssueTitle("a").value()).hasSize(1);
        assertThat(new IssueTitle("a".repeat(200)).value()).hasSize(200);
        for (String bad : new String[] {null, "", "  ", "a".repeat(201), "two\nlines"}) {
            failsWith("issue.invalid_title", () -> new IssueTitle(bad));
        }
    }

    @Test
    void issueDescriptionsKeepTheirMarkdown() {
        assertThat(new IssueDescription(null).value()).isEmpty();
        assertThat(new IssueDescription("    code\n\n- a\n\n  ").value()).isEqualTo("    code\n\n- a");
        assertThat(new IssueDescription("a".repeat(20_000)).value()).hasSize(20_000);
        failsWith("issue.invalid_description", () -> new IssueDescription("a".repeat(20_001)));
        failsWith("issue.invalid_description", () -> new IssueDescription("a" + (char) 0 + "b"));
    }

    @Test
    void issueKeysAreTheProjectsKeyAndANumber() {
        IssueKey key = new IssueKey(new ProjectKey("WEB"), 12);
        assertThat(key.value()).isEqualTo("WEB-12");
        assertThat(IssueKey.inAddress("web-12")).isEqualTo(key);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "WEB", "WEB-", "WEB-0", "WEB-012", "WEB-1x", "W-1", "12", "WEB-9999999999", "WEB_1"})
    void otherShapesNameNoIssue(String text) {
        failsWith("issue.not_found", () -> IssueKey.inAddress(text));
    }
}
