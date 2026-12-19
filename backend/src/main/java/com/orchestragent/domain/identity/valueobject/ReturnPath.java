package com.orchestragent.domain.identity.valueobject;

/**
 * Where to send the person after sign-in: a path of this site only, never another origin. Holding one means the path
 * was checked.
 */
public final class ReturnPath {

    public static final ReturnPath HOME = new ReturnPath("/");
    private static final int MAX_LENGTH = 2048;

    private final String value;

    private ReturnPath(String value) {
        this.value = value;
    }

    /** The candidate when it is a same-origin path, else {@link #HOME}. */
    public static ReturnPath of(String candidate) {
        return isPathOfThisSite(candidate) ? new ReturnPath(candidate) : HOME;
    }

    private static boolean isPathOfThisSite(String candidate) {
        if (candidate == null || candidate.isEmpty() || candidate.length() > MAX_LENGTH) {
            return false;
        }
        if (candidate.charAt(0) != '/' || candidate.startsWith("//") || candidate.indexOf('\\') >= 0) {
            return false;
        }
        // Browsers drop tabs and new lines, so "/\t/evil.com" would become "//evil.com": no control characters.
        for (int i = 0; i < candidate.length(); i++) {
            char c = candidate.charAt(i);
            if (c < 0x20 || c == 0x7f) {
                return false;
            }
        }
        return true;
    }

    public String value() {
        return value;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof ReturnPath other && other.value.equals(value);
    }

    @Override
    public int hashCode() {
        return value.hashCode();
    }

    @Override
    public String toString() {
        return value;
    }
}
