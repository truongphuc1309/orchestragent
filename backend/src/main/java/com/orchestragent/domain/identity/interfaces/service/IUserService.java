package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Collection;
import java.util.List;

public interface IUserService {

    /** The signed-in person; a token of an account that no longer exists signs the caller out. */
    User me(UserId id);

    /** The accounts with these IDs that exist, in no particular order; for lists that show people. */
    List<User> findAll(Collection<UserId> ids);
}
