package com.orchestragent.daemon.cli.runner;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;

/**
 * Makes a file name from the server safe to use as a name on this computer. The server cleans the names it stores, but
 * a name is data from other people, so the daemon decides what reaches its file system: only the last part of
 * a path, only letters, digits, marks, dots, dashes and underscores (everything else becomes {@code _}), no leading or
 * trailing dots, no names that Windows reserves for devices, at most {@value #MAX_LENGTH} characters with the
 * extension kept.
 */
final class SafeFileNames {

    static final int MAX_LENGTH = 100;
    private static final int MAX_EXTENSION = 12;
    private static final Set<String> RESERVED = Set.of(
            "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9", "LPT1",
            "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9");

    private SafeFileNames() {
    }

    /** The safe name, or {@code fallback} when nothing usable is left. */
    static String of(String name, String fallback) {
        if (name == null) {
            return fallback;
        }
        String text = Normalizer.normalize(name, Normalizer.Form.NFC);
        text = text.substring(Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\')) + 1);

        StringBuilder clean = new StringBuilder();
        text.codePoints().forEach(cp -> {
            boolean allowed = Character.isLetterOrDigit(cp)
                    || Character.getType(cp) == Character.NON_SPACING_MARK
                    || Character.getType(cp) == Character.COMBINING_SPACING_MARK
                    || cp == '.' || cp == '-' || cp == '_';
            clean.appendCodePoint(allowed ? cp : '_');
        });

        String result = stripDots(clean.toString());
        result = limit(result);
        if (result.isEmpty()) {
            return fallback;
        }
        String base = result.contains(".") ? result.substring(0, result.indexOf('.')) : result;
        if (RESERVED.contains(base.toUpperCase(Locale.ROOT))) {
            result = "_" + result;
        }
        return result;
    }

    private static String stripDots(String text) {
        int start = 0;
        int end = text.length();
        while (start < end && text.charAt(start) == '.') {
            start++;
        }
        while (end > start && text.charAt(end - 1) == '.') {
            end--;
        }
        return text.substring(start, end);
    }

    /** Cuts a long name in the middle of its base, keeping a short extension. */
    private static String limit(String text) {
        if (text.codePointCount(0, text.length()) <= MAX_LENGTH) {
            return text;
        }
        int dot = text.lastIndexOf('.');
        String extension = dot > 0 && text.length() - dot <= MAX_EXTENSION ? text.substring(dot) : "";
        String base = dot > 0 && !extension.isEmpty() ? text.substring(0, dot) : text;
        int room = MAX_LENGTH - extension.codePointCount(0, extension.length());
        int end = base.offsetByCodePoints(0, Math.min(room, base.codePointCount(0, base.length())));
        return stripDots(base.substring(0, end)) + extension;
    }
}
