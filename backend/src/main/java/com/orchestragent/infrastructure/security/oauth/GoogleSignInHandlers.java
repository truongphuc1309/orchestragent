package com.orchestragent.infrastructure.security.oauth;

import com.orchestragent.domain.identity.enums.SignInRefusalReason;
import com.orchestragent.domain.identity.exception.RevocationUnavailableException;
import com.orchestragent.domain.identity.interfaces.service.ISignInService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.valueobject.GoogleIdentity;
import com.orchestragent.domain.identity.valueobject.ISignInResult;
import com.orchestragent.domain.identity.valueobject.ReturnPath;
import com.orchestragent.infrastructure.security.SessionCookies;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;

/**
 * End of the Google redirect (design D1). Success: the identity is checked and the account created or updated, then
 * the browser gets its token pair as cookies and goes back to the page it asked for. No HTTP session is created and
 * Google's own tokens are dropped here. Failure: back to the sign-in page with a reason.
 */
public class GoogleSignInHandlers implements AuthenticationSuccessHandler, AuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(GoogleSignInHandlers.class);

    private final ISignInService signIn;
    private final ITokenService tokens;
    private final SessionCookies cookies;
    private final String baseUrl;

    public GoogleSignInHandlers(ISignInService signIn, ITokenService tokens, SessionCookies cookies, String baseUrl) {
        this.signIn = signIn;
        this.tokens = tokens;
        this.cookies = cookies;
        this.baseUrl = baseUrl;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                        Authentication authentication) throws IOException {
        if (!(authentication.getPrincipal() instanceof OidcUser user)) {
            refuse(response, SignInRefusalReason.FAILED);
            return;
        }
        GoogleIdentity identity = new GoogleIdentity(user.getSubject(), user.getEmail(),
                Boolean.TRUE.equals(user.getEmailVerified()), user.getFullName());
        ISignInResult result = signIn.googleSucceeded(identity);
        switch (result) {
            case ISignInResult.Refused refused -> {
                log.info("Google sign-in refused: {}", refused.reason().wire());
                refuse(response, refused.reason());
            }
            case ISignInResult.SignedIn signedIn -> {
                try {
                    cookies.write(response, tokens.issueForBrowser(signedIn.user().id()));
                } catch (RevocationUnavailableException e) {
                    refuse(response, SignInRefusalReason.FAILED);
                    return;
                }
                Object attribute = request.getAttribute(CookieAuthorizationRequestRepository.RETURN_TO_ATTRIBUTE);
                ReturnPath returnTo = attribute instanceof ReturnPath path ? path : ReturnPath.HOME;
                response.sendRedirect(baseUrl + returnTo.value());
            }
        }
    }

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response,
                                        AuthenticationException exception) throws IOException {
        String error = exception instanceof OAuth2AuthenticationException oauth ? oauth.getError().getErrorCode() : "";
        log.info("Google sign-in failed: {}", error);
        refuse(response, "access_denied".equals(error) ? SignInRefusalReason.CANCELLED : SignInRefusalReason.FAILED);
    }

    private void refuse(HttpServletResponse response, SignInRefusalReason reason) throws IOException {
        response.sendRedirect(baseUrl + "/sign-in?error=" + reason.wire());
    }
}
