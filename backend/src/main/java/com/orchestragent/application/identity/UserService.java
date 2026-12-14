package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.shared.valueobject.UserId;
import org.springframework.transaction.annotation.Transactional;

public class UserService implements IUserService {

    private final IUserRepository users;

    public UserService(IUserRepository users) {
        this.users = users;
    }

    @Override
    @Transactional(readOnly = true)
    public User me(UserId id) {
        return users.findById(id).orElseThrow(AuthFailures::unauthenticated);
    }
}
