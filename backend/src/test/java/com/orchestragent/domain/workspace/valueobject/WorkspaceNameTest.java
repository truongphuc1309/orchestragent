package com.orchestragent.domain.workspace.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.exception.DomainException;
import org.junit.jupiter.api.Test;

class WorkspaceNameTest {

    private static void refused(String value, String code) {
        assertThatThrownBy(() -> new WorkspaceName(value)).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void spacesAtTheEndsAreRemoved() {
        assertThat(new WorkspaceName("  Studio Nine ").value()).isEqualTo("Studio Nine");
    }

    @Test
    void aNameIsNeededAndSaysSo() {
        assertThatThrownBy(() -> new WorkspaceName(" ")).hasMessage("Workspace name is required.");
        refused(null, "workspace.name_required");
    }

    @Test
    void aHundredCharactersAreAcceptedAndOneMoreIsNot() {
        assertThat(new WorkspaceName("a".repeat(100)).value()).hasSize(100);
        refused("a".repeat(101), "workspace.name_too_long");
    }

    @Test
    void oneLineWithoutControlCharacters() {
        refused("Acme\nLabs", "workspace.name_invalid");
    }
}
