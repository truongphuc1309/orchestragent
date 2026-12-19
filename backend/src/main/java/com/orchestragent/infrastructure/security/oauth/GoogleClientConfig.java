package com.orchestragent.infrastructure.security.oauth;

import com.orchestragent.infrastructure.security.AuthProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.ClientRegistrations;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;

/**
 * The Google client. With no issuer set it uses Google's published endpoints; with AUTH_OIDC_ISSUER_URI it reads the
 * issuer's discovery document at start (the fake Google of development, tests and E2E).
 */
@Configuration(proxyBeanMethods = false)
public class GoogleClientConfig {

    @Bean
    ClientRegistrationRepository clientRegistrationRepository(AuthProperties properties) {
        ClientRegistration.Builder builder = properties.oidcIssuerUri().isEmpty()
                ? CommonOAuth2Provider.GOOGLE.getBuilder("google")
                : ClientRegistrations.fromIssuerLocation(properties.oidcIssuerUri()).registrationId("google");
        ClientRegistration google = builder
                .clientId(properties.googleClientId())
                .clientSecret(properties.googleClientSecret())
                .redirectUri(properties.baseUrl() + "/login/oauth2/code/{registrationId}")
                .scope("openid", "email", "profile")
                .clientName("Google")
                .build();
        return new InMemoryClientRegistrationRepository(google);
    }
}
