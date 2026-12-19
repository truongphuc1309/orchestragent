package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** What a project is for: up to 2,000 characters of text that may span lines, or empty. */
public record ProjectDescription(String value) {

    public static final int MAX_LENGTH = 2_000;

    public ProjectDescription {
        value = value == null ? "" : value.strip();
        if (value.length() > MAX_LENGTH) {
            throw invalid("The description must be at most " + MAX_LENGTH + " characters.");
        }
        if (value.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\r' && c != '\t')) {
            throw invalid("The description must not contain control characters.");
        }
    }

    private static DomainException invalid(String message) {
        return new DomainException(ErrorKind.INVALID, "project.invalid_description", message);
    }
}
