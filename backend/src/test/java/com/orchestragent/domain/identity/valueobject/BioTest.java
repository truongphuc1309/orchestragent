package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class BioTest {

    private static void refused(String value, String code) {
        assertThatThrownBy(() -> new Bio(value)).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void lineBreaksAreKeptInOneForm() {
        assertThat(new Bio(" one\r\ntwo\n\tthree ").value()).isEqualTo("one\ntwo\n\tthree");
    }

    @Test
    void itMayBeEmpty() {
        assertThat(new Bio(null).value()).isEmpty();
        assertThat(new Bio("  \n ").value()).isEmpty();
    }

    @Test
    void fiveHundredCharactersAreAcceptedAndOneMoreIsNot() {
        assertThat(new Bio("a".repeat(500)).value()).hasSize(500);
        refused("a".repeat(501), "profile.bio_too_long");
    }

    @Test
    void otherControlCharactersAreRefused() {
        refused("a\bb", "profile.bio_invalid");
    }
}
