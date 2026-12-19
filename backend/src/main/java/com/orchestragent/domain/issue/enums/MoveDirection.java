package com.orchestragent.domain.issue.enums;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Arrays;
import java.util.Locale;

/** Where a status goes inside its category. */
public enum MoveDirection {
    UP, DOWN;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static MoveDirection of(String code) {
        return Arrays.stream(values()).filter(v -> v.code().equals(code)).findFirst()
                .orElseThrow(() -> new DomainException(ErrorKind.INVALID, "status.invalid_direction",
                        "The direction must be up or down."));
    }
}
