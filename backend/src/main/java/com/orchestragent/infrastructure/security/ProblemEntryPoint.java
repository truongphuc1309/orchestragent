package com.orchestragent.infrastructure.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

/** 401 as a problem detail; the code says whether a refresh can help. 403 for a refused CSRF token. */
public class ProblemEntryPoint implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final ProblemResponses problems;

    public ProblemEntryPoint(ProblemResponses problems) {
        this.problems = problems;
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException e)
            throws IOException {
        boolean expired = "auth.token_expired".equals(request.getAttribute(AccessTokenFilter.FAILURE_CODE));
        problems.write(request, response, HttpStatus.UNAUTHORIZED,
                expired ? "auth.token_expired" : "auth.unauthenticated",
                expired ? "The access token has expired." : "Sign in again.", null);
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException e)
            throws IOException {
        problems.write(request, response, HttpStatus.FORBIDDEN, "auth.forbidden",
                "The request was refused (missing or wrong CSRF token).", null);
    }
}
