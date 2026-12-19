package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/**
 * What an issue is about: up to 20,000 characters of Markdown, or empty. Kept as written; the clients make it safe to show.
 * Spaces at the start stay, because there they can mean a code block.
 */
public record IssueDescription(String value) {

    public static final int MAX_LENGTH = 20_000;

    public IssueDescription {
        value = value == null ? "" : value.stripTrailing();
        if (value.length() > MAX_LENGTH) {
            throw invalid("The description must be at most " + MAX_LENGTH + " characters.");
        }
        if (value.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\r' && c != '\t')) {
            throw invalid("The description must not contain control characters.");
        }
    }

    private static DomainException invalid(String message) {
        return new DomainException(ErrorKind.INVALID, "issue.invalid_description", message);
    }
}
