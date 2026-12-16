package com.orchestragent.presentation.web.identity.response;

import com.orchestragent.domain.identity.entity.User;
import java.util.UUID;

/** {@code avatarUrl} is null when the person has no picture. */
public record MeResponse(UUID id, String email, String displayName, String bio, String avatarUrl) {
    public static MeResponse of(User u) {
        return new MeResponse(u.id().value(), u.email(), u.displayName(), u.bio(),
                u.avatar().map(a -> "/api/users/" + u.id() + "/avatar/" + a.id()).orElse(null));
    }
}
