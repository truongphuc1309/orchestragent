package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class ProfileChangeTest {

    @Test
    void nullMeansUnchangedAndAnEmptyBioIsAChange() {
        assertThat(ProfileChange.of(null, null).displayName()).isEmpty();
        assertThat(ProfileChange.of(null, null).bio()).isEmpty();
        assertThat(ProfileChange.of("Ana", "").displayName()).contains(new DisplayName("Ana"));
        assertThat(ProfileChange.of("Ana", "").bio()).contains(new Bio(""));
    }

    @Test
    void theValuesAreChecked() {
        assertThatThrownBy(() -> ProfileChange.of("", null)).isInstanceOf(DomainException.class);
        assertThatThrownBy(() -> ProfileChange.of(null, "a".repeat(501))).isInstanceOf(DomainException.class);
    }
}
