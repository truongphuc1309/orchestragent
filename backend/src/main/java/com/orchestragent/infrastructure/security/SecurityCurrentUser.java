package com.orchestragent.infrastructure.security;

import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import java.util.Optional;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
class SecurityCurrentUser implements ICurrentUser {

    @Override
    public Optional<Caller> caller() {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof AccessAuthentication auth) {
            var c = auth.claims();
            return Optional.of(new Caller(c.userId(), c.machineId(), c.expiresAt()));
        }
        return Optional.empty();
    }
}
