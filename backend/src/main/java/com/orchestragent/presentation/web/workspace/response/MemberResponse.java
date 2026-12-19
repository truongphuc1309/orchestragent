package com.orchestragent.presentation.web.workspace.response;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.workspace.entity.Member;
import java.time.Instant;
import java.util.UUID;

/** A member with what the members page shows of the person. */
public record MemberResponse(UUID userId, String displayName, String email, String avatarUrl, String role,
                             Instant joinedAt) {

    /** {@code user} is empty only when the account no longer exists. */
    public static MemberResponse of(Member m, User user) {
        return new MemberResponse(m.userId().value(), user == null ? "Unknown user" : user.displayName(),
                user == null ? "" : user.email(), user == null ? null : avatarUrl(user), m.role().code(), m.joinedAt());
    }

    public static String avatarUrl(User u) {
        return u.avatar().map(a -> "/api/users/" + u.id() + "/avatar/" + a.id()).orElse(null);
    }
}
