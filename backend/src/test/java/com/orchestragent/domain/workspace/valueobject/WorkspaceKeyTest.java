package com.orchestragent.domain.workspace.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class WorkspaceKeyTest {

    private static void refused(String value) {
        assertThatThrownBy(() -> new WorkspaceKey(value)).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo("workspace.invalid_key"));
    }

    @Test
    void aKeyIsKeptInUpperCaseAndWrittenInLowerCaseInAddresses() {
        WorkspaceKey key = new WorkspaceKey(" acme ");
        assertThat(key.value()).isEqualTo("ACME");
        assertThat(key.address()).isEqualTo("acme");
    }

    @Test
    void twoAndTenLettersAreTheEdges() {
        assertThat(new WorkspaceKey("AB").value()).isEqualTo("AB");
        assertThat(new WorkspaceKey("ABCDEFGHIJ").value()).isEqualTo("ABCDEFGHIJ");
        refused("A");
        refused("ABCDEFGHIJK");
    }

    @Test
    void onlyLettersFromAToZ() {
        refused("ACME1");
        refused("ÉCOLE");
        refused("AC ME");
        refused("AC-ME");
        refused("");
        refused(null);
    }
}
