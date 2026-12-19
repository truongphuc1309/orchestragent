package com.orchestragent.infrastructure.security;

import com.orchestragent.domain.identity.valueobject.TokenClaims;
import java.util.List;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

/** A request signed in with a valid access token. Holds the claims, never the token itself. */
public final class AccessAuthentication extends AbstractAuthenticationToken {

    private final TokenClaims claims;

    public AccessAuthentication(TokenClaims claims) {
        super(List.of(new SimpleGrantedAuthority("ROLE_" + claims.audience().name())));
        this.claims = claims;
        setAuthenticated(true);
    }

    public TokenClaims claims() {
        return claims;
    }

    @Override
    public Object getCredentials() {
        return "";
    }

    @Override
    public Object getPrincipal() {
        return claims.userId();
    }

    @Override
    public String getName() {
        return claims.userId().toString();
    }
}
