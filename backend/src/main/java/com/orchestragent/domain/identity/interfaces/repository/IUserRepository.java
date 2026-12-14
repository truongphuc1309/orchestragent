package com.orchestragent.domain.identity.interfaces.repository;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Optional;

public interface IUserRepository {

    Optional<User> findById(UserId id);

    Optional<User> findByGoogleSubject(String googleSubject);

    /** Inserts a new user, or updates email and display name of the user with this ID. */
    User save(User user);
}
