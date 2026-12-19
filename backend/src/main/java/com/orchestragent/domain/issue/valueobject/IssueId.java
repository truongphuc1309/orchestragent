package com.orchestragent.domain.issue.valueobject;

import java.util.Objects;
import java.util.UUID;

public record IssueId(UUID value) {

    public IssueId {
        Objects.requireNonNull(value);
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
