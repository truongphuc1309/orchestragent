package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * An address someone was invited with: trimmed and in lower case, so one address is one invitation whatever its case.
 * The shape check is simple on purpose: Google decides which addresses exist, the invitation only has to match one.
 */
public record InvitedEmail(String value) {

    public static final int MAX_LENGTH = 320;
    private static final Pattern SHAPE = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");

    public InvitedEmail {
        value = value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
        if (value.length() > MAX_LENGTH || !SHAPE.matcher(value).matches()
                || value.chars().anyMatch(Character::isISOControl)) {
            throw new DomainException(ErrorKind.INVALID, "invitation.invalid_email", "Enter a valid email address.");
        }
    }

    /** True when an account's email is this address, ignoring case. */
    public boolean matches(String accountEmail) {
        return accountEmail != null && value.equals(accountEmail.strip().toLowerCase(Locale.ROOT));
    }
}
