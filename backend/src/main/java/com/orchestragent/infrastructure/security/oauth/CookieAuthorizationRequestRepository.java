package com.orchestragent.infrastructure.security.oauth;

import com.orchestragent.domain.identity.valueobject.ReturnPath;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.client.web.AuthorizationRequestRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import tools.jackson.databind.json.JsonMapper;

/**
 * Keeps the pending Google authorization request in a short-lived, signed, HttpOnly cookie instead of an HTTP
 * session (design D1). The cookie holds state, nonce and the PKCE verifier; the signature stops anyone from forging
 * one, and it lives 10 minutes. When the request is used, its {@link ReturnPath} is left in a request attribute.
 */
public class CookieAuthorizationRequestRepository implements AuthorizationRequestRepository<OAuth2AuthorizationRequest> {

    public static final String COOKIE = "oa_oauth2";
    public static final String RETURN_TO_ATTRIBUTE = CookieAuthorizationRequestRepository.class.getName() + ".returnTo";
    static final String RETURN_TO = "returnTo";
    static final Duration LIFETIME = Duration.ofMinutes(10);

    private final byte[] key;
    private final boolean secure;
    private final JsonMapper json;
    private final Clock clock;

    public CookieAuthorizationRequestRepository(String jwtSecret, boolean secure, JsonMapper json, Clock clock) {
        // A key of its own, derived from the secret, so the cookie signature never doubles as a token signature.
        this.key = hmac(jwtSecret.getBytes(StandardCharsets.UTF_8), "oauth2-authorization-request");
        this.secure = secure;
        this.json = json;
        this.clock = clock;
    }

    record Stored(String authorizationUri, String clientId, String redirectUri, Set<String> scopes, String state,
                  Map<String, String> additionalParameters, Map<String, String> attributes,
                  String authorizationRequestUri, long expiresAt) {
    }

    @Override
    public OAuth2AuthorizationRequest loadAuthorizationRequest(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie c : cookies) {
            if (COOKIE.equals(c.getName())) {
                return decode(c.getValue());
            }
        }
        return null;
    }

    @Override
    public void saveAuthorizationRequest(OAuth2AuthorizationRequest authorizationRequest, HttpServletRequest request,
                                         HttpServletResponse response) {
        if (authorizationRequest == null) {
            write(response, "", Duration.ZERO);
            return;
        }
        write(response, encode(authorizationRequest), LIFETIME);
    }

    @Override
    public OAuth2AuthorizationRequest removeAuthorizationRequest(HttpServletRequest request,
                                                                 HttpServletResponse response) {
        OAuth2AuthorizationRequest found = loadAuthorizationRequest(request);
        write(response, "", Duration.ZERO);
        if (found != null) {
            Object returnTo = found.getAttribute(RETURN_TO);
            request.setAttribute(RETURN_TO_ATTRIBUTE, ReturnPath.of(returnTo == null ? null : returnTo.toString()));
        }
        return found;
    }

    private void write(HttpServletResponse response, String value, Duration maxAge) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(COOKIE, value)
                .httpOnly(true).secure(secure).sameSite("Lax").path("/").maxAge(maxAge).build().toString());
    }

    String encode(OAuth2AuthorizationRequest r) {
        Map<String, String> parameters = new LinkedHashMap<>();
        r.getAdditionalParameters().forEach((k, v) -> parameters.put(k, String.valueOf(v)));
        Map<String, String> attributes = new LinkedHashMap<>();
        r.getAttributes().forEach((k, v) -> attributes.put(k, String.valueOf(v)));
        Stored stored = new Stored(r.getAuthorizationUri(), r.getClientId(), r.getRedirectUri(), r.getScopes(),
                r.getState(), parameters, attributes, r.getAuthorizationRequestUri(),
                clock.instant().plus(LIFETIME).toEpochMilli());
        String payload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(json.writeValueAsString(stored).getBytes(StandardCharsets.UTF_8));
        return payload + "." + sign(payload);
    }

    OAuth2AuthorizationRequest decode(String value) {
        if (value == null || value.length() > 8192) {
            return null;
        }
        int dot = value.lastIndexOf('.');
        if (dot < 1) {
            return null;
        }
        String payload = value.substring(0, dot);
        byte[] expected = sign(payload).getBytes(StandardCharsets.US_ASCII);
        if (!MessageDigest.isEqual(expected, value.substring(dot + 1).getBytes(StandardCharsets.US_ASCII))) {
            return null;
        }
        try {
            Stored s = json.readValue(Base64.getUrlDecoder().decode(payload), Stored.class);
            if (clock.millis() > s.expiresAt()) {
                return null;
            }
            return OAuth2AuthorizationRequest.authorizationCode()
                    .authorizationUri(s.authorizationUri())
                    .clientId(s.clientId())
                    .redirectUri(s.redirectUri())
                    .scopes(s.scopes())
                    .state(s.state())
                    .additionalParameters(p -> p.putAll(s.additionalParameters()))
                    .attributes(a -> a.putAll(s.attributes()))
                    .authorizationRequestUri(s.authorizationRequestUri())
                    .build();
        } catch (RuntimeException e) {
            return null;
        }
    }

    private String sign(String payload) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(hmac(key, payload));
    }

    private static byte[] hmac(byte[] key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException("HmacSHA256 is not available", e);
        }
    }
}
