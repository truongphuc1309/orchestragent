package com.orchestragent.presentation.web.identity.response;

import com.orchestragent.domain.identity.entity.User;
import java.util.UUID;

public record MeResponse(UUID id, String email, String displayName) {
    public static MeResponse of(User u) {
        return new MeResponse(u.id().value(), u.email(), u.displayName());
    }
}
