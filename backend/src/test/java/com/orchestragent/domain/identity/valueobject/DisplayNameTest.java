package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class DisplayNameTest {

    private static void refused(String value, String code) {
        assertThatThrownBy(() -> new DisplayName(value)).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void spacesAtTheEndsAreRemoved() {
        assertThat(new DisplayName("  Đặng Thu  ").value()).isEqualTo("Đặng Thu");
    }

    @Test
    void aNameIsNeeded() {
        refused(null, "profile.name_required");
        refused("", "profile.name_required");
        refused(" \t ", "profile.name_required");
    }

    @Test
    void aHundredCharactersAreAcceptedAndOneMoreIsNot() {
        assertThat(new DisplayName(" " + "a".repeat(100) + " ").value()).hasSize(100);
        refused("a".repeat(101), "profile.name_too_long");
    }

    @Test
    void aNameIsOneLineWithoutControlCharacters() {
        refused("Ana\nSilva", "profile.name_invalid");
        refused("Ana\bSilva", "profile.name_invalid");
    }
}
