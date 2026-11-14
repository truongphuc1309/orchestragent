package com.orchestragent.agent.domain;

import com.orchestragent.shared.error.ValidationException;
import java.util.Locale;

/**
 * How much effort the AI tool puts into a run. The codes are the ones Claude Code takes after {@code --effort}.
 * An agent without an effort uses the tool's own default.
 */
public enum Effort {
    LOW,
    MEDIUM,
    HIGH,
    XHIGH,
    MAX;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** Blank means "the tool's default" and is null; anything else must be a known code. */
    public static Effort fromCode(String code) {
        if (code == null || code.isBlank()) {
            return null;
        }
        try {
            return valueOf(code.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException unknown) {
            throw new ValidationException("agent.invalid_effort", "Unknown effort: " + code);
        }
    }
}
