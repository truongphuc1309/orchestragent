package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * The workspace's address: 2 to 10 letters A to Z, kept in upper case, unique ignoring case and never changed. It is
 * written in lower case in addresses ({@code /w/acme}). It is not a prefix of issue IDs.
 */
public record WorkspaceKey(String value) {

    public static final int MIN_LENGTH = 2;
    public static final int MAX_LENGTH = 10;
    private static final Pattern SHAPE = Pattern.compile("[A-Z]{" + MIN_LENGTH + "," + MAX_LENGTH + "}");

    public WorkspaceKey {
        value = value == null ? "" : value.strip().toUpperCase(Locale.ROOT);
        if (!SHAPE.matcher(value).matches()) {
            throw new DomainException(ErrorKind.INVALID, "workspace.invalid_key",
                    "The key must be 2 to 10 letters from A to Z.");
        }
    }

    /** The form used in addresses. */
    public String address() {
        return value.toLowerCase(Locale.ROOT);
    }
}
