package com.orchestragent.infrastructure.security;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.interfaces.service.ISessionService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * The two browser endpoints that work on the session cookies: {@code POST /api/auth/refresh} (rotation, design D5)
 * and {@code POST /api/auth/logout} (both tokens blacklisted, cookies cleared, machines untouched). Runs after the
 * CSRF filter, so both need the CSRF header.
 */
public class BrowserSessionFilter extends OncePerRequestFilter {

    static final RequestMatcher REFRESH = PathPatternRequestMatcher.withDefaults()
            .matcher(HttpMethod.POST, "/api/auth/refresh");
    static final RequestMatcher LOGOUT = PathPatternRequestMatcher.withDefaults()
            .matcher(HttpMethod.POST, "/api/auth/logout");

    private final ISessionService sessions;
    private final ITokenService tokens;
    private final SessionCookies cookies;
    private final ProblemResponses problems;

    public BrowserSessionFilter(ISessionService sessions, ITokenService tokens, SessionCookies cookies,
                                ProblemResponses problems) {
        this.sessions = sessions;
        this.tokens = tokens;
        this.cookies = cookies;
        this.problems = problems;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (REFRESH.matches(request)) {
            refresh(request, response);
        } else if (LOGOUT.matches(request)) {
            logout(request, response);
        } else {
            chain.doFilter(request, response);
        }
    }

    private void refresh(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String token = SessionCookies.read(request, SessionCookies.REFRESH).orElse(null);
        try {
            TokenPair pair = sessions.refresh(token, Audience.WEB, request.getRemoteAddr());
            cookies.write(response, pair);
            response.setStatus(HttpServletResponse.SC_NO_CONTENT);
        } catch (DomainException e) {
            if (e.kind() == ErrorKind.UNAUTHENTICATED) {
                cookies.clear(response);
            }
            problems.write(request, response, e);
        }
    }

    private void logout(HttpServletRequest request, HttpServletResponse response) throws IOException {
        try {
            tokens.signOut(SessionCookies.read(request, SessionCookies.ACCESS).orElse(null),
                    SessionCookies.read(request, SessionCookies.REFRESH).orElse(null));
        } catch (DomainException e) {
            // The tokens could not be revoked: keep the cookies so the person can try again.
            problems.write(request, response, e);
            return;
        }
        cookies.clear(response);
        response.setStatus(HttpServletResponse.SC_NO_CONTENT);
    }
}
