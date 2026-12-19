package com.orchestragent.support;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** Small files that start like pictures (or like something else): the server looks at the first bytes only. */
public final class Pictures {

    private Pictures() {
    }

    public static byte[] png(String marker) {
        return concat(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'}, marker);
    }

    public static byte[] jpeg(String marker) {
        return concat(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0}, marker);
    }

    public static byte[] webp(String marker) {
        return concat(new byte[] {'R', 'I', 'F', 'F', 1, 2, 3, 4, 'W', 'E', 'B', 'P'}, marker);
    }

    public static byte[] gif() {
        return "GIF89a...".getBytes(StandardCharsets.US_ASCII);
    }

    public static byte[] svg() {
        return "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
                .getBytes(StandardCharsets.US_ASCII);
    }

    /** A PNG of exactly this many bytes. */
    public static byte[] pngOfSize(int bytes) {
        return Arrays.copyOf(png(""), bytes);
    }

    private static byte[] concat(byte[] start, String marker) {
        byte[] end = marker.getBytes(StandardCharsets.UTF_8);
        byte[] all = Arrays.copyOf(start, start.length + end.length);
        System.arraycopy(end, 0, all, start.length, end.length);
        return all;
    }
}
