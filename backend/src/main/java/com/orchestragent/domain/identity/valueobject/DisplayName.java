package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** The name a person chose: one line of 1 to 100 characters, without spaces at the ends. */
public record DisplayName(String value) {

    public static final int MAX_LENGTH = 100;

    public DisplayName {
        value = value == null ? "" : value.strip();
        if (value.isEmpty()) {
            throw new DomainException(ErrorKind.INVALID, "profile.name_required", "Name is required.");
        }
        if (value.length() > MAX_LENGTH) {
            throw new DomainException(ErrorKind.INVALID, "profile.name_too_long",
                    "Name must be at most " + MAX_LENGTH + " characters.");
        }
        if (value.chars().anyMatch(Character::isISOControl)) {
            throw new DomainException(ErrorKind.INVALID, "profile.name_invalid",
                    "Name must be one line without control characters.");
        }
    }
}
