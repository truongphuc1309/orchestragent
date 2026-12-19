package com.orchestragent.presentation.web.issue.response;

import com.orchestragent.domain.issue.entity.Status;
import java.util.UUID;

/** {@code issueCount} includes the issues of archived projects. */
public record StatusResponse(UUID id, String name, String color, String category, int issueCount) {

    public static StatusResponse of(Status s, int issueCount) {
        return new StatusResponse(s.id().value(), s.name().value(), s.color().code(), s.category().code(), issueCount);
    }
}
