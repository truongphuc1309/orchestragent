package com.orchestragent.issue.domain;

import com.orchestragent.shared.id.Identifier;
import com.orchestragent.shared.id.UuidV7;
import java.util.Objects;
import java.util.UUID;

public record AttachmentId(UUID value) implements Identifier {

    public AttachmentId {
        Objects.requireNonNull(value, "value");
    }

    public static AttachmentId generate() {
        return new AttachmentId(UuidV7.next());
    }
}
