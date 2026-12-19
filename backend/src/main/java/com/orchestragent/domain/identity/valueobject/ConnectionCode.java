package com.orchestragent.domain.identity.valueobject;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.Optional;

/**
 * The code a person checks on the approval page: 8 letters from an alphabet without vowels (no words) and without
 * look-alikes, shown as {@code XXXX-XXXX}. Input is upper-cased and stripped of dashes and spaces.
 */
public final class ConnectionCode {

    public static final String ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
    public static final int LENGTH = 8;

    private final String value;

    private ConnectionCode(String value) {
        this.value = value;
    }

    public static ConnectionCode random(SecureRandom random) {
        StringBuilder sb = new StringBuilder(LENGTH);
        for (int i = 0; i < LENGTH; i++) {
            sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return new ConnectionCode(sb.toString());
    }

    /** Reads what a person typed or what the link carried; empty when it cannot be a code. */
    public static Optional<ConnectionCode> parse(String input) {
        if (input == null || input.length() > 32) {
            return Optional.empty();
        }
        StringBuilder sb = new StringBuilder(LENGTH);
        for (char c : input.toUpperCase(Locale.ROOT).toCharArray()) {
            if (c == '-' || c == ' ') {
                continue;
            }
            if (ALPHABET.indexOf(c) < 0) {
                return Optional.empty();
            }
            sb.append(c);
        }
        return sb.length() == LENGTH ? Optional.of(new ConnectionCode(sb.toString())) : Optional.empty();
    }

    /** Without the dash; what gets hashed. */
    public String normalized() {
        return value;
    }

    public String display() {
        return value.substring(0, 4) + "-" + value.substring(4);
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof ConnectionCode other && other.value.equals(value);
    }

    @Override
    public int hashCode() {
        return value.hashCode();
    }

    @Override
    public String toString() {
        return display();
    }
}
