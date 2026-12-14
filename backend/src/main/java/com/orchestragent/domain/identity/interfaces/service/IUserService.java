package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.shared.valueobject.UserId;

public interface IUserService {

    /** The signed-in person; a token of an account that no longer exists signs the caller out. */
    User me(UserId id);
}
