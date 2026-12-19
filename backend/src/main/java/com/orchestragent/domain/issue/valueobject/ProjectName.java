package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** A project's name: one line of 1 to 80 characters, without spaces at the ends. */
public record ProjectName(String value) {

    public static final int MAX_LENGTH = 80;

    public ProjectName {
        value = value == null ? "" : value.strip();
        if (value.isEmpty() || value.length() > MAX_LENGTH || value.chars().anyMatch(Character::isISOControl)) {
            throw new DomainException(ErrorKind.INVALID, "project.invalid_name",
                    "The name must be one line of 1 to " + MAX_LENGTH + " characters.");
        }
    }
}
