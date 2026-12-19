package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** A status's name: one line of 1 to 30 characters, without spaces at the ends, unique in its workspace ignoring case. */
public record StatusName(String value) {

    public static final int MAX_LENGTH = 30;

    public StatusName {
        value = value == null ? "" : value.strip();
        if (value.isEmpty() || value.length() > MAX_LENGTH || value.chars().anyMatch(Character::isISOControl)) {
            throw new DomainException(ErrorKind.INVALID, "status.invalid_name",
                    "The name must be one line of 1 to " + MAX_LENGTH + " characters.");
        }
    }

    public boolean sameAs(StatusName other) {
        return value.equalsIgnoreCase(other.value);
    }
}
