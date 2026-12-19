package com.orchestragent.domain.identity.interfaces.repository;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Accounts. Sign-in, profile and picture each write their own columns, so none undoes another. */
public interface IUserRepository {

    Optional<User> findById(UserId id);

    Optional<User> findByGoogleSubject(String googleSubject);

    /** The accounts with these IDs that exist, in one query. */
    List<User> findAllById(Collection<UserId> ids);

    /**
     * Inserts a new account. When the Google subject already has one, only its email is updated: the name, bio and
     * avatar belong to the person. Returns the account as stored.
     */
    User save(User user);

    /** Changes the given parts of the profile and nothing else. */
    void updateProfile(UserId id, ProfileChange change);

    /**
     * Sets or clears the avatar and returns the one it replaced, whose file is then no longer used. Two changes at
     * once return two different avatars.
     */
    Optional<Avatar> replaceAvatar(UserId id, Optional<Avatar> avatar);
}
