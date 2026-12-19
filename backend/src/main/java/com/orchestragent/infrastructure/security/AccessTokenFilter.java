package com.orchestragent.infrastructure.security;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.exception.RevocationUnavailableException;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.valueobject.IAccessCheck;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Optional;
import java.util.function.Function;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Reads the access token of a request (the cookie for the browser API, the Bearer header for the daemon API) and
 * signs the request in when the token is valid, of the right audience and not revoked (design D4). An expired token
 * leaves a reason for the entry point (auth.token_expired). When revocations cannot be checked the request is
 * refused with 503, never let through.
 *
 * <p>The signed-in context is also saved on the request. Without that, Spring Security's SessionManagementFilter takes
 * every request for a new sign-in and replaces the CSRF token each time, so a write sent while a read is being answered
 * carries an old token and gets 403.
 */
public class AccessTokenFilter extends OncePerRequestFilter {

    public static final String FAILURE_CODE = AccessTokenFilter.class.getName() + ".code";

    /** Keeps the context for this request only; it must be the kind the filter chains use (SecurityConfig). */
    private final SecurityContextRepository contexts = new RequestAttributeSecurityContextRepository();
    private final Function<HttpServletRequest, Optional<String>> source;
    private final Audience audience;
    private final ITokenService tokens;
    private final ProblemResponses problems;

    private AccessTokenFilter(Function<HttpServletRequest, Optional<String>> source, Audience audience,
                              ITokenService tokens, ProblemResponses problems) {
        this.source = source;
        this.audience = audience;
        this.tokens = tokens;
        this.problems = problems;
    }

    public static AccessTokenFilter fromCookie(ITokenService tokens, ProblemResponses problems) {
        return new AccessTokenFilter(r -> SessionCookies.read(r, SessionCookies.ACCESS), Audience.WEB, tokens, problems);
    }

    public static AccessTokenFilter fromBearer(ITokenService tokens, ProblemResponses problems) {
        return new AccessTokenFilter(AccessTokenFilter::bearer, Audience.MACHINE, tokens, problems);
    }

    static Optional<String> bearer(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return Optional.empty();
        }
        String token = header.substring(7).trim();
        return token.isEmpty() ? Optional.empty() : Optional.of(token);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Optional<String> token = source.apply(request);
        if (token.isPresent()) {
            IAccessCheck check;
            try {
                check = tokens.checkAccess(token.get(), audience);
            } catch (RevocationUnavailableException e) {
                problems.write(request, response, e);
                return;
            }
            switch (check) {
                case IAccessCheck.Granted granted -> {
                    var context = SecurityContextHolder.createEmptyContext();
                    context.setAuthentication(new AccessAuthentication(granted.claims()));
                    SecurityContextHolder.setContext(context);
                    contexts.saveContext(context, request, response);
                }
                case IAccessCheck.Expired expired -> request.setAttribute(FAILURE_CODE, "auth.token_expired");
                case IAccessCheck.Refused refused -> request.setAttribute(FAILURE_CODE, "auth.unauthenticated");
            }
        }
        chain.doFilter(request, response);
    }
}
