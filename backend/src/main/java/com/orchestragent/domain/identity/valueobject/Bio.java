package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** "About you": optional plain text of at most 500 characters. Line breaks are kept, as {@code \n}. */
public record Bio(String value) {

    public static final int MAX_LENGTH = 500;

    public Bio {
        value = value == null ? "" : value.replace("\r\n", "\n").strip();
        if (value.length() > MAX_LENGTH) {
            throw new DomainException(ErrorKind.INVALID, "profile.bio_too_long",
                    "About you must be at most " + MAX_LENGTH + " characters.");
        }
        if (value.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\t')) {
            throw new DomainException(ErrorKind.INVALID, "profile.bio_invalid",
                    "About you must not contain control characters.");
        }
    }
}
