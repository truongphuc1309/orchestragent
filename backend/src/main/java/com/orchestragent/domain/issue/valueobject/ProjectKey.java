package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.issue.exception.IssueFailures;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * A project's short name and the prefix of its issues' keys: 2 to 10 letters A to Z, kept in upper case, unique in its
 * workspace and never changed.
 */
public record ProjectKey(String value) {

    public static final int MIN_LENGTH = 2;
    public static final int MAX_LENGTH = 10;
    private static final Pattern SHAPE = Pattern.compile("[A-Z]{" + MIN_LENGTH + "," + MAX_LENGTH + "}");

    public ProjectKey {
        value = normalized(value);
        if (!SHAPE.matcher(value).matches()) {
            throw new DomainException(ErrorKind.INVALID, "project.invalid_key",
                    "The key must be 2 to 10 letters from A to Z.");
        }
    }

    /** The key in an address, in any case. Text that cannot be a key names no project, so it is "not found". */
    public static ProjectKey inAddress(String text) {
        if (!SHAPE.matcher(normalized(text)).matches()) {
            throw IssueFailures.projectNotFound();
        }
        return new ProjectKey(text);
    }

    private static String normalized(String text) {
        return text == null ? "" : text.strip().toUpperCase(Locale.ROOT);
    }
}
