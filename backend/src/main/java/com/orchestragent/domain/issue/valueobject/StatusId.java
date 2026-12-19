package com.orchestragent.domain.issue.valueobject;

import java.util.Objects;
import java.util.UUID;

public record StatusId(UUID value) {

    public StatusId {
        Objects.requireNonNull(value);
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
