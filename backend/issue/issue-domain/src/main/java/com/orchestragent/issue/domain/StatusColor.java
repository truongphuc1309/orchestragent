package com.orchestragent.issue.domain;

import com.orchestragent.shared.error.ValidationException;
import java.util.Locale;

/**
 * The colours a person can give a status. They are names, not values: the UI maps each name to a design token,
 * so the look can change without touching stored data.
 */
public enum StatusColor {
    GRAY,
    BLUE,
    GREEN,
    YELLOW,
    ORANGE,
    RED,
    PURPLE,
    TEAL,
    PINK;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static StatusColor fromCode(String code) {
        try {
            return valueOf(code.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException unknown) {
            throw new ValidationException("status.invalid_color", "Unknown status colour: " + code);
        }
    }
}
