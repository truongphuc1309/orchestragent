package com.orchestragent.domain.identity.entity;

import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

/**
 * A person. The account is keyed by the Google subject; the email follows Google, may change and is not unique. The
 * name comes from Google when the account is created and then belongs to the person, like the bio and the avatar.
 */
public record User(UserId id, String googleSubject, String email, String displayName, String bio,
                   Optional<Avatar> avatar, Instant createdAt) {

    public User {
        Objects.requireNonNull(id);
        Objects.requireNonNull(googleSubject);
        Objects.requireNonNull(email);
        Objects.requireNonNull(displayName);
        Objects.requireNonNull(bio);
        Objects.requireNonNull(avatar);
        Objects.requireNonNull(createdAt);
    }

    /** A new account: no about text and no picture yet. */
    public User(UserId id, String googleSubject, String email, String displayName, Instant createdAt) {
        this(id, googleSubject, email, displayName, "", Optional.empty(), createdAt);
    }
}
