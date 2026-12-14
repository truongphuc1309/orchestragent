package com.orchestragent.support;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * A small browser for integration tests: keeps cookies, never follows redirects, and presents itself as coming
 * through the Vite origin (X-Forwarded-*) like the development proxy does, so the OAuth redirect URI matches.
 */
public final class BrowserClient {

    public static final String APP_ORIGIN = "http://localhost:5173";

    private final HttpClient http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(Duration.ofSeconds(5)).build();
    private final String server;
    private final Map<String, String> cookies = new LinkedHashMap<>();
    private final List<String> setCookieHeaders = new ArrayList<>();

    public BrowserClient(int port) {
        this.server = "http://localhost:" + port;
    }

    public Map<String, String> cookies() {
        return cookies;
    }

    /** Every Set-Cookie header this browser received, oldest first. */
    public List<String> setCookieHeaders() {
        return setCookieHeaders;
    }

    public Optional<String> lastSetCookie(String name) {
        for (int i = setCookieHeaders.size() - 1; i >= 0; i--) {
            if (setCookieHeaders.get(i).startsWith(name + "=")) {
                return Optional.of(setCookieHeaders.get(i));
            }
        }
        return Optional.empty();
    }

    public BrowserClient copy() {
        BrowserClient other = new BrowserClient(Integer.parseInt(server.substring(server.lastIndexOf(':') + 1)));
        other.cookies.putAll(cookies);
        return other;
    }

    public HttpResponse<String> get(String path) {
        return send(request(path).GET());
    }

    /** A write from the app: sends the CSRF header taken from the XSRF-TOKEN cookie. */
    public HttpResponse<String> post(String path) {
        return send(withCsrf(request(path)).POST(HttpRequest.BodyPublishers.noBody()));
    }

    public HttpResponse<String> postWithoutCsrf(String path) {
        return send(request(path).POST(HttpRequest.BodyPublishers.noBody()));
    }

    public HttpResponse<String> delete(String path) {
        return send(withCsrf(request(path)).DELETE());
    }

    /** Makes sure the CSRF cookie is there (any GET gives it). */
    public void ensureCsrf() {
        if (!cookies.containsKey("XSRF-TOKEN")) {
            get("/api/me");
        }
    }

    private HttpRequest.Builder withCsrf(HttpRequest.Builder builder) {
        ensureCsrf();
        String token = cookies.get("XSRF-TOKEN");
        return token == null ? builder : builder.header("X-XSRF-TOKEN", token);
    }

    private HttpRequest.Builder request(String path) {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(server + path)).timeout(Duration.ofSeconds(20))
                .header("X-Forwarded-Host", "localhost:5173")
                .header("X-Forwarded-Proto", "http")
                .header("X-Forwarded-Port", "5173");
        if (!cookies.isEmpty()) {
            StringBuilder header = new StringBuilder();
            cookies.forEach((k, v) -> header.append(header.isEmpty() ? "" : "; ").append(k).append('=').append(v));
            b.header("Cookie", header.toString());
        }
        return b;
    }

    public HttpResponse<String> send(HttpRequest.Builder builder) {
        try {
            HttpResponse<String> response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            for (String header : response.headers().allValues("Set-Cookie")) {
                setCookieHeaders.add(header);
                String pair = header.split(";", 2)[0];
                int eq = pair.indexOf('=');
                String name = pair.substring(0, eq);
                String value = pair.substring(eq + 1);
                boolean deleted = value.isEmpty() || header.toLowerCase().contains("max-age=0");
                if (deleted) {
                    cookies.remove(name);
                } else {
                    cookies.put(name, value);
                }
            }
            return response;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    /**
     * Signs in through the real redirects: the app sends the browser to the fake Google, the fake Google's login form
     * is filled with this subject and these claims, and its answer goes back to the app's callback. Returns the
     * app's final response (a redirect).
     */
    public HttpResponse<String> signInWithGoogle(String subject, String claimsJson, String returnTo) {
        String start = "/oauth2/authorization/google" + (returnTo == null ? "" : "?returnTo=" + encode(returnTo));
        HttpResponse<String> toGoogle = get(start);
        if (toGoogle.statusCode() != 302) {
            throw new IllegalStateException("No redirect to Google: " + toGoogle.statusCode());
        }
        String authorize = toGoogle.headers().firstValue("Location").orElseThrow();
        String form = "username=" + encode(subject) + "&claims=" + encode(claimsJson);
        HttpResponse<String> fromGoogle = send(HttpRequest.newBuilder(URI.create(authorize))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form)));
        String callback = fromGoogle.headers().firstValue("Location").orElseThrow();
        if (!callback.startsWith(APP_ORIGIN)) {
            throw new IllegalStateException("Unexpected callback " + callback);
        }
        return get(callback.substring(APP_ORIGIN.length()));
    }

    public HttpResponse<String> signInWithGoogle(String subject, String email) {
        return signInWithGoogle(subject, claims(email, true, "Test User"), "/");
    }

    public static String claims(String email, boolean verified, String name) {
        return "{\"email\": \"" + email + "\", \"email_verified\": " + verified + ", \"name\": \"" + name + "\"}";
    }

    public static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
