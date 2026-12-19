package com.orchestragent.domain.workspace.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class InvitedEmailTest {

    private static void refused(String value) {
        assertThatThrownBy(() -> new InvitedEmail(value)).isInstanceOfSatisfying(DomainException.class, e -> {
            assertThat(e.code()).isEqualTo("invitation.invalid_email");
            assertThat(e.getMessage()).isEqualTo("Enter a valid email address.");
        });
    }

    @Test
    void anAddressIsTrimmedAndInLowerCase() {
        assertThat(new InvitedEmail("  Sam@Acme.DEV ").value()).isEqualTo("sam@acme.dev");
    }

    @Test
    void anAccountMatchesIgnoringCase() {
        InvitedEmail email = new InvitedEmail("lena@acme.dev");
        assertThat(email.matches("Lena@ACME.dev")).isTrue();
        assertThat(email.matches("lena@acme.de")).isFalse();
        assertThat(email.matches(null)).isFalse();
    }

    @Test
    void wrongShapesAreRefused() {
        refused("sam@");
        refused("sam");
        refused("@acme.dev");
        refused("sam@acme");
        refused("sam smith@acme.dev");
        refused("sam@@acme.dev");
        refused("");
        refused(null);
    }

    @Test
    void threeHundredTwentyCharactersAreTheLimit() {
        String local = "a".repeat(64);
        String atLimit = local + "@" + "b".repeat(320 - 64 - 1 - 4) + ".dev";
        assertThat(new InvitedEmail(atLimit).value()).hasSize(320);
        refused("a" + atLimit);
    }
}
