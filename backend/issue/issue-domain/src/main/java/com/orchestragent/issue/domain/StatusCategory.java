package com.orchestragent.issue.domain;

import com.orchestragent.shared.error.ValidationException;
import java.util.Locale;

/**
 * What a status means for the work, whatever people call it. Workflow rules look at the category, never at the
 * name: an agent that starts a task moves the issue to the first {@code IN_PROGRESS} status, an approved review
 * goes to the first {@code DONE} status, and sending work back goes to the first {@code TODO} status. A workspace
 * always keeps at least one status of each category, so those moves always have a target.
 */
public enum StatusCategory {
    TODO,
    IN_PROGRESS,
    DONE;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** True for the category that ends the work: nothing more is expected on the issue. */
    public boolean isClosed() {
        return this == DONE;
    }

    public static StatusCategory fromCode(String code) {
        try {
            return valueOf(code.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException unknown) {
            throw new ValidationException("status.invalid_category", "Unknown status category: " + code);
        }
    }
}
