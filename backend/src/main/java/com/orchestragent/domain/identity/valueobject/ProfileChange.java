package com.orchestragent.domain.identity.valueobject;

import java.util.Objects;
import java.util.Optional;

/** What a person changes about themselves; an empty part stays as it is. */
public record ProfileChange(Optional<DisplayName> displayName, Optional<Bio> bio) {

    public ProfileChange {
        Objects.requireNonNull(displayName);
        Objects.requireNonNull(bio);
    }

    /** Checks the given values; null means unchanged. */
    public static ProfileChange of(String displayName, String bio) {
        return new ProfileChange(Optional.ofNullable(displayName).map(DisplayName::new),
                Optional.ofNullable(bio).map(Bio::new));
    }
}
