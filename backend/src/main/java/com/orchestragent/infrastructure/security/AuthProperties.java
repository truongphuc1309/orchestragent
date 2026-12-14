package com.orchestragent.infrastructure.security;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Sign-in settings, from the environment (see .env.example). The server refuses to start without a JWT secret of at
 * least 32 bytes, an app base URL and a Google client.
 */
@ConfigurationProperties("orchestragent.auth")
public record AuthProperties(
        String jwtSecret,
        String baseUrl,
        String allowedDomains,
        String oidcIssuerUri,
        String googleClientId,
        String googleClientSecret,
        Boolean cookieSecure,
        Integer deviceStartsPerIpPerHour,
        Integer wrongCodesPerAccountPerHour,
        Integer refreshesPerIpPerHour,
        Duration devicePollInterval) {

    public AuthProperties {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT_SECRET must be set to at least 32 bytes (openssl rand -base64 48)");
        }
        if (baseUrl == null || !(baseUrl.startsWith("http://") || baseUrl.startsWith("https://"))) {
            throw new IllegalStateException("APP_BASE_URL must be set to the public address of the web app");
        }
        baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        if (googleClientId == null || googleClientId.isBlank()) {
            throw new IllegalStateException("GOOGLE_CLIENT_ID must be set");
        }
        allowedDomains = allowedDomains == null ? "" : allowedDomains;
        oidcIssuerUri = oidcIssuerUri == null ? "" : oidcIssuerUri.trim();
        googleClientSecret = googleClientSecret == null ? "" : googleClientSecret;
        cookieSecure = cookieSecure == null ? Boolean.valueOf(baseUrl.startsWith("https://")) : cookieSecure;
        deviceStartsPerIpPerHour = deviceStartsPerIpPerHour == null ? 20 : deviceStartsPerIpPerHour;
        wrongCodesPerAccountPerHour = wrongCodesPerAccountPerHour == null ? 10 : wrongCodesPerAccountPerHour;
        refreshesPerIpPerHour = refreshesPerIpPerHour == null ? 300 : refreshesPerIpPerHour;
        devicePollInterval = devicePollInterval == null ? Duration.ofSeconds(5) : devicePollInterval;
    }

    @Override
    public String toString() {
        return "AuthProperties[baseUrl=" + baseUrl + ", issuer=" + oidcIssuerUri + "]";
    }
}
