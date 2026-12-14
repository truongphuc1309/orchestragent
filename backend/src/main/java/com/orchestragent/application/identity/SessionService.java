package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.service.ISessionService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.policy.SignInLimits;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;

/** Refresh of the browser and of the CLI, limited per address (design D9). */
public class SessionService implements ISessionService {

    private final ITokenService tokens;
    private final IRateLimiter rateLimiter;
    private final SignInLimits limits;

    public SessionService(ITokenService tokens, IRateLimiter rateLimiter, SignInLimits limits) {
        this.tokens = tokens;
        this.rateLimiter = rateLimiter;
        this.limits = limits;
    }

    @Override
    public TokenPair refresh(String refreshToken, Audience audience, String ipAddress) {
        rateLimiter.hit("refresh", ipAddress, limits.refreshesPerIpPerHour(), SignInLimits.WINDOW);
        if (refreshToken == null || refreshToken.isBlank()) {
            throw AuthFailures.unauthenticated();
        }
        return tokens.refresh(refreshToken, audience);
    }
}
