package com.orchestragent.issue.domain;

import com.orchestragent.shared.id.Identifier;
import com.orchestragent.shared.id.UuidV7;
import java.util.Objects;
import java.util.UUID;

public record StatusId(UUID value) implements Identifier {

    public StatusId {
        Objects.requireNonNull(value, "value");
    }

    public static StatusId generate() {
        return new StatusId(UuidV7.next());
    }
}
