package com.orchestragent.presentation.web.issue.response;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.presentation.web.workspace.response.MemberResponse;
import java.util.Map;
import java.util.UUID;

/** Who an issue is about or who changed it. {@code type} is always "person" until agents exist. */
public record ActorResponse(String type, UUID id, String name, String avatarUrl) {

    /** {@code known} lacks only an account that no longer exists. */
    public static ActorResponse person(UserId id, Map<UserId, User> known) {
        User user = known.get(id);
        return new ActorResponse("person", id.value(), user == null ? "Unknown user" : user.displayName(),
                user == null ? null : MemberResponse.avatarUrl(user));
    }
}
