package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.shared.enums.ImageType;

/** A person's picture with its bytes, ready to be sent. */
public record AvatarFile(ImageType type, byte[] content) {
}
