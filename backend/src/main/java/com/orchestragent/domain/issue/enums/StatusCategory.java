package com.orchestragent.domain.issue.enums;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Arrays;
import java.util.Locale;

/** What a status means to the workflow, in the order of the board. */
public enum StatusCategory {
    TODO, IN_PROGRESS, DONE;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static StatusCategory of(String code) {
        return Arrays.stream(values()).filter(v -> v.code().equals(code)).findFirst()
                .orElseThrow(() -> new DomainException(ErrorKind.INVALID, "status.invalid_category",
                        "The category must be todo, in_progress or done."));
    }
}
