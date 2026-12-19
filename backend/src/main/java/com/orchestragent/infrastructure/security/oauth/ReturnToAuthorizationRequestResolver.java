package com.orchestragent.infrastructure.security.oauth;

import com.orchestragent.domain.identity.valueobject.ReturnPath;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestCustomizers;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

/**
 * {@code /oauth2/authorization/google?returnTo=/path}: the default request with PKCE, plus the page to return to
 * after sign-in, kept only when it is a path of this site.
 */
public class ReturnToAuthorizationRequestResolver implements OAuth2AuthorizationRequestResolver {

    private final DefaultOAuth2AuthorizationRequestResolver delegate;

    public ReturnToAuthorizationRequestResolver(ClientRegistrationRepository registrations) {
        this.delegate = new DefaultOAuth2AuthorizationRequestResolver(registrations, "/oauth2/authorization");
        this.delegate.setAuthorizationRequestCustomizer(OAuth2AuthorizationRequestCustomizers.withPkce());
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
        return withReturnTo(delegate.resolve(request), request);
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
        return withReturnTo(delegate.resolve(request, clientRegistrationId), request);
    }

    private static OAuth2AuthorizationRequest withReturnTo(OAuth2AuthorizationRequest resolved,
                                                           HttpServletRequest request) {
        if (resolved == null) {
            return null;
        }
        ReturnPath returnTo = ReturnPath.of(request.getParameter("returnTo"));
        return OAuth2AuthorizationRequest.from(resolved)
                .attributes(a -> a.put(CookieAuthorizationRequestRepository.RETURN_TO, returnTo.value()))
                .build();
    }
}
