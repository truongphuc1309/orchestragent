package com.orchestragent.daemon.cli.runner;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class SafeFileNamesTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "report.pdf|report.pdf",
            "my report (final).pdf|my_report__final_.pdf",
            "../../etc/passwd|passwd",
            "..\\..\\Windows\\system.ini|system.ini",
            "C:\\Users\\me\\key.txt|key.txt",
            "/etc/shadow|shadow",
            "báo cáo.pdf|báo_cáo.pdf",
            "a:b*c?d\"e<f>g;h.txt|a_b_c_d_e_f_g_h.txt",
            "...hidden|hidden",
            "name...|name",
    })
    void aNameKeepsOnlyItsLastPartAndSafeCharacters(String raw, String expected) {
        assertThat(SafeFileNames.of(raw, "file")).isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(strings = {"CON", "con.txt", "NUL", "aux.tar.gz", "COM1", "LPT9.log", "Prn"})
    void namesThatWindowsReservesForDevicesGetAPrefix(String raw) {
        assertThat(SafeFileNames.of(raw, "file")).startsWith("_").endsWith(raw);
    }

    @Test
    void controlCharactersBecomeUnderscores() {
        assertThat(SafeFileNames.of("x\u0000y.txt", "file")).isEqualTo("x_y.txt");
    }

    @Test
    void aNameThatBecomesNothingFallsBack() {
        assertThat(SafeFileNames.of("", "file")).isEqualTo("file");
        assertThat(SafeFileNames.of(null, "file")).isEqualTo("file");
        assertThat(SafeFileNames.of("....", "file")).isEqualTo("file");
        assertThat(SafeFileNames.of("dir/", "file")).isEqualTo("file");
        assertThat(SafeFileNames.of("..", "file")).isEqualTo("file");
    }

    @Test
    void aLongNameIsCutButKeepsItsExtension() {
        String result = SafeFileNames.of("a".repeat(300) + ".pdf", "file");

        assertThat(result).hasSize(SafeFileNames.MAX_LENGTH).endsWith("a.pdf");
        assertThat(SafeFileNames.of("b".repeat(300), "file")).hasSize(SafeFileNames.MAX_LENGTH);
    }

    @Test
    void theResultNeverContainsASeparatorOrAnythingThatCouldLeaveTheFolder() {
        String[] hostile = {"a/../b", "a\\..\\b", "..%2f..%2fx", "a\u202Eb", "\u0007bell", "~root", "$HOME", "`id`", "a b"};
        for (String raw : hostile) {
            String result = SafeFileNames.of(raw, "file");
            assertThat(result).doesNotContain("/").doesNotContain("\\").doesNotContain(":").doesNotStartWith(".");
            assertThat(result).matches("[\\p{L}\\p{N}\\p{M}._-]+");
        }
    }
}
