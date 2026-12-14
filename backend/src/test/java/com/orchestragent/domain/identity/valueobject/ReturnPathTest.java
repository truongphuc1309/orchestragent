package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ReturnPathTest {

    @ParameterizedTest
    @ValueSource(strings = {"/", "/w/demo/issues", "/w/demo/issues/WEB-1?tab=log#c-3", "/device?code=WDJB-MJHT"})
    void pathsOfThisSiteAreKept(String path) {
        assertThat(ReturnPath.of(path).value()).isEqualTo(path);
    }

    @ParameterizedTest
    @ValueSource(strings = {"//evil.com", "https://evil.com", "/\\evil", "\\\\evil.com", "evil.com", "javascript:alert(1)",
            "/\t/evil.com", "/\n/evil.com", " /x", ""})
    void anythingElseBecomesTheHomePage(String path) {
        assertThat(ReturnPath.of(path)).isEqualTo(ReturnPath.HOME);
    }

    @Test
    void missingOrHugeIsTheHomePage() {
        assertThat(ReturnPath.of(null)).isEqualTo(ReturnPath.HOME);
        assertThat(ReturnPath.of("/" + "a".repeat(3000))).isEqualTo(ReturnPath.HOME);
    }

    @Test
    void theHomePageIsTheRoot() {
        assertThat(ReturnPath.HOME.value()).isEqualTo("/");
    }

    @Test
    void twoEqualPathsAreTheSameValue() {
        ReturnPath same = ReturnPath.of("/device");
        assertThat(ReturnPath.of("/device")).isEqualTo(same).hasSameHashCodeAs(same);
        assertThat(ReturnPath.of("/device")).isNotEqualTo(ReturnPath.of("/w/demo"));
    }
}
