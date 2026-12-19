package com.orchestragent.domain.issue.enums;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Arrays;
import java.util.Locale;

/** How urgent an issue is, the most urgent first. */
public enum Priority {
    URGENT, HIGH, MEDIUM, LOW, NONE;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Priority of(String code) {
        return Arrays.stream(values()).filter(v -> v.code().equals(code)).findFirst()
                .orElseThrow(() -> new DomainException(ErrorKind.INVALID, "issue.invalid_priority",
                        "The priority must be urgent, high, medium, low or none."));
    }
}
