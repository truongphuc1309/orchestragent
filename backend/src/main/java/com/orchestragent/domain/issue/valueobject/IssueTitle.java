package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** An issue's title: one line of 1 to 200 characters, without spaces at the ends. */
public record IssueTitle(String value) {

    public static final int MAX_LENGTH = 200;

    public IssueTitle {
        value = value == null ? "" : value.strip();
        if (value.isEmpty() || value.length() > MAX_LENGTH || value.chars().anyMatch(Character::isISOControl)) {
            throw new DomainException(ErrorKind.INVALID, "issue.invalid_title",
                    "The title must be one line of 1 to " + MAX_LENGTH + " characters.");
        }
    }
}
