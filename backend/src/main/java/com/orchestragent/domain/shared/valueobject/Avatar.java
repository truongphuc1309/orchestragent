package com.orchestragent.domain.shared.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.enums.ImageType;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.util.IdUtil;
import java.util.Objects;
import java.util.UUID;

/**
 * An uploaded picture. The file is in the file storage; its owner keeps this ID and type. Every upload gets a new ID,
 * so the address of a picture always means the same bytes and may be cached for good.
 */
public record Avatar(UUID id, ImageType type) {

    public static final int MAX_BYTES = 2 * 1024 * 1024;

    public Avatar {
        Objects.requireNonNull(id);
        Objects.requireNonNull(type);
    }

    /** A new picture for this file, after checking its size and its real type. */
    public static Avatar forUpload(byte[] content) {
        if (content.length == 0) {
            throw new DomainException(ErrorKind.INVALID, "avatar.empty", "The file is empty.");
        }
        if (content.length > MAX_BYTES) {
            throw new DomainException(ErrorKind.INVALID, "avatar.too_large", "The picture must be at most 2 MB.");
        }
        ImageType type = ImageType.detect(content).orElseThrow(() -> new DomainException(ErrorKind.INVALID,
                "avatar.unsupported_type", "The picture must be a PNG, JPEG or WebP file."));
        return new Avatar(IdUtil.newV7(), type);
    }
}
