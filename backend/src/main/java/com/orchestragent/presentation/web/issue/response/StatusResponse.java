package com.orchestragent.presentation.web.issue.response;

import com.orchestragent.domain.issue.entity.Status;
import java.util.UUID;

/** {@code issueCount} is 0 until issues exist. */
public record StatusResponse(UUID id, String name, String color, String category, int issueCount) {

    public static StatusResponse of(Status s) {
        return new StatusResponse(s.id().value(), s.name().value(), s.color().code(), s.category().code(), 0);
    }
}
