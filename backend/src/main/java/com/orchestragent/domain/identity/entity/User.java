package com.orchestragent.domain.identity.entity;

import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Objects;

/** A person. The account is keyed by the Google subject; the email may change and is not unique. */
public record User(UserId id, String googleSubject, String email, String displayName, Instant createdAt) {

    public User {
        Objects.requireNonNull(id);
        Objects.requireNonNull(googleSubject);
        Objects.requireNonNull(email);
        Objects.requireNonNull(displayName);
        Objects.requireNonNull(createdAt);
    }
}
