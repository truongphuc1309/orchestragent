package com.orchestragent.issue.domain;

import com.orchestragent.shared.error.ValidationException;
import java.util.Locale;

/**
 * Why an issue needs a person, independent of its status. {@code REVIEW}: an agent finished and its work
 * awaits a decision. {@code FAILED}: the agent's run failed. It is set by the agent's work and cleared when the
 * issue changes status, a new run starts, or a reviewer decides.
 */
public enum Attention {
    REVIEW,
    FAILED;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Attention fromCode(String code) {
        try {
            return valueOf(code.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException unknown) {
            throw new ValidationException("issue.invalid_attention", "Unknown attention: " + code);
        }
    }
}
