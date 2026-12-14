package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class AllowedDomainsTest {

    @Test
    void anEmptyListAllowsAnyAccount() {
        assertThat(AllowedDomains.parse("").allows("a@anything.io")).isTrue();
        assertThat(AllowedDomains.parse(null).allows("a@anything.io")).isTrue();
        assertThat(AllowedDomains.parse(" , ").isUnrestricted()).isTrue();
    }

    @Test
    void domainsMatchIgnoringCaseAndSpaces() {
        AllowedDomains d = AllowedDomains.parse(" Company.com, @example.org ");
        assertThat(d.allows("ada@company.com")).isTrue();
        assertThat(d.allows("ada@COMPANY.COM")).isTrue();
        assertThat(d.allows("ada@example.org")).isTrue();
    }

    @Test
    void otherDomainsAndLookAlikesAreRefused() {
        AllowedDomains d = AllowedDomains.parse("company.com");
        assertThat(d.allows("ada@gmail.com")).isFalse();
        assertThat(d.allows("ada@evilcompany.com")).isFalse();
        assertThat(d.allows("ada@company.com.evil.io")).isFalse();
        assertThat(d.allows("ada@sub.company.com")).isFalse();
        assertThat(d.allows("company.com")).isFalse();
        assertThat(d.allows(null)).isFalse();
    }
}
