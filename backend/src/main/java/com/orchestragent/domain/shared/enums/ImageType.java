package com.orchestragent.domain.shared.enums;

import java.util.Arrays;
import java.util.Optional;

/**
 * The picture formats the app accepts. The format is read from the first bytes of a file, never from its name or the
 * type its sender declares. SVG is left out on purpose: it can carry scripts.
 */
public enum ImageType {
    PNG("image/png"),
    JPEG("image/jpeg"),
    WEBP("image/webp");

    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    private static final byte[] JPEG_SIGNATURE = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] RIFF = {'R', 'I', 'F', 'F'};
    private static final byte[] WEBP_TAG = {'W', 'E', 'B', 'P'};

    private final String mediaType;

    ImageType(String mediaType) {
        this.mediaType = mediaType;
    }

    public String mediaType() {
        return mediaType;
    }

    /** The format of this file, or empty when it is none of them. */
    public static Optional<ImageType> detect(byte[] content) {
        if (hasAt(content, 0, PNG_SIGNATURE)) {
            return Optional.of(PNG);
        }
        if (hasAt(content, 0, JPEG_SIGNATURE)) {
            return Optional.of(JPEG);
        }
        if (hasAt(content, 0, RIFF) && hasAt(content, 8, WEBP_TAG)) {
            return Optional.of(WEBP);
        }
        return Optional.empty();
    }

    /** The type with this media type, as stored; an unknown one is a programming error. */
    public static ImageType ofMediaType(String mediaType) {
        return Arrays.stream(values()).filter(t -> t.mediaType.equals(mediaType)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown image type " + mediaType));
    }

    private static boolean hasAt(byte[] content, int offset, byte[] expected) {
        return content.length >= offset + expected.length
                && Arrays.equals(content, offset, offset + expected.length, expected, 0, expected.length);
    }
}
