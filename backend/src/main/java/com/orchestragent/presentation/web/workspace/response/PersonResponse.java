package com.orchestragent.presentation.web.workspace.response;

import com.orchestragent.domain.identity.entity.User;
import java.util.UUID;

/** A person shown in a list; {@code avatarUrl} is null without a picture. */
public record PersonResponse(UUID id, String displayName, String avatarUrl) {

    public static PersonResponse of(User u) {
        return new PersonResponse(u.id().value(), u.displayName(), MemberResponse.avatarUrl(u));
    }
}
