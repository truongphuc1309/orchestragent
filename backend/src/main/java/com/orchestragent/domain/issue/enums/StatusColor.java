package com.orchestragent.domain.issue.enums;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Arrays;
import java.util.Locale;

/** The nine colours of a status; the clients decide how each one looks. */
public enum StatusColor {
    GREY, BLUE, GREEN, YELLOW, RED, PURPLE, ORANGE, TEAL, PINK;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static StatusColor of(String code) {
        return Arrays.stream(values()).filter(v -> v.code().equals(code)).findFirst()
                .orElseThrow(() -> new DomainException(ErrorKind.INVALID, "status.invalid_color",
                        "The colour must be grey, blue, green, yellow, red, purple, orange, teal or pink."));
    }
}
