package com.orchestragent.infrastructure.security;

import com.orchestragent.domain.identity.policy.TokenLifetimes;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;

/**
 * The browser's tokens (design D2): {@code oa_access} on Path=/api and {@code oa_refresh} on Path=/api/auth, both
 * HttpOnly and SameSite=Lax. The access cookie outlives its token on purpose: an expired token must still reach the
 * server, which answers auth.token_expired so the app refreshes instead of signing out.
 */
public class SessionCookies {

    public static final String ACCESS = "oa_access";
    public static final String REFRESH = "oa_refresh";
    static final String ACCESS_PATH = "/api";
    static final String REFRESH_PATH = "/api/auth";

    private final boolean secure;

    public SessionCookies(boolean secure) {
        this.secure = secure;
    }

    public static Optional<String> read(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        for (Cookie c : cookies) {
            if (name.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                return Optional.of(c.getValue());
            }
        }
        return Optional.empty();
    }

    public void write(HttpServletResponse response, TokenPair pair) {
        add(response, ACCESS, pair.accessToken(), ACCESS_PATH, TokenLifetimes.REFRESH);
        add(response, REFRESH, pair.refreshToken(), REFRESH_PATH, TokenLifetimes.REFRESH);
    }

    public void clear(HttpServletResponse response) {
        add(response, ACCESS, "", ACCESS_PATH, Duration.ZERO);
        add(response, REFRESH, "", REFRESH_PATH, Duration.ZERO);
    }

    private void add(HttpServletResponse response, String name, String value, String path, Duration maxAge) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(name, value)
                .httpOnly(true).secure(secure).sameSite("Lax").path(path).maxAge(maxAge).build().toString());
    }
}
