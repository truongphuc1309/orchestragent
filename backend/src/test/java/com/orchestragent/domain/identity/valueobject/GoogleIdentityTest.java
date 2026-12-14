package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GoogleIdentityTest {

    @Test
    void onlyAVerifiedEmailIsUsable() {
        assertThat(new GoogleIdentity("s", "ada@example.com", true, "Ada").hasUsableEmail()).isTrue();
        assertThat(new GoogleIdentity("s", "ada@example.com", false, "Ada").hasUsableEmail()).isFalse();
        assertThat(new GoogleIdentity("s", null, true, "Ada").hasUsableEmail()).isFalse();
        assertThat(new GoogleIdentity("s", "not-an-email", true, "Ada").hasUsableEmail()).isFalse();
    }

    @Test
    void theDisplayNameFallsBackToTheEmail() {
        assertThat(new GoogleIdentity("s", "ada@example.com", true, " Ada Lovelace ").displayName())
                .isEqualTo("Ada Lovelace");
        assertThat(new GoogleIdentity("s", "ada@example.com", true, null).displayName()).isEqualTo("ada");
    }

    @Test
    void theDomainIsLowerCase() {
        assertThat(new GoogleIdentity("s", "Ada@Example.COM", true, "").emailDomain()).isEqualTo("example.com");
    }
}
