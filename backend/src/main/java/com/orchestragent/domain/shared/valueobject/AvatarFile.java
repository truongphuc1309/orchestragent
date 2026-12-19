package com.orchestragent.domain.shared.valueobject;

import com.orchestragent.domain.shared.enums.ImageType;

/** A picture (of a person or a workspace) with its bytes, ready to be sent. */
public record AvatarFile(ImageType type, byte[] content) {
}
