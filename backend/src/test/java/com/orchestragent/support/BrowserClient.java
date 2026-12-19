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

    /** A write from the app with a JSON body. */
    public HttpResponse<String> post(String path, String json) {
        return send(withCsrf(request(path)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)));
    }

    public HttpResponse<String> postWithoutCsrf(String path) {
        return send(request(path).POST(HttpRequest.BodyPublishers.noBody()));
    }

    /** A write whose CSRF header was read earlier (or made up); the cookie goes as it is now. */
    public HttpResponse<String> postWithCsrf(String path, String csrfHeader) {
        return send(request(path).header("X-XSRF-TOKEN", csrfHeader).POST(HttpRequest.BodyPublishers.noBody()));
    }

    public HttpResponse<String> delete(String path) {
        return send(withCsrf(request(path)).DELETE());
    }

    public HttpResponse<String> patch(String path, String json) {
        return send(withCsrf(request(path)).header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(json)));
    }

    /** Uploads a file as the multipart part "file", the way a browser form does. */
    public HttpResponse<String> putFile(String path, String fileName, String declaredType, byte[] content) {
        return send(multipart(withCsrf(request(path)), fileName, declaredType, content));
    }

    public HttpResponse<String> putFileWithoutCsrf(String path, String fileName, String declaredType, byte[] content) {
        return send(multipart(request(path), fileName, declaredType, content));
    }

    private static HttpRequest.Builder multipart(HttpRequest.Builder request, String fileName, String declaredType,
                                                 byte[] content) {
        String boundary = "----test-boundary";
        byte[] head = ("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + fileName
                + "\"\r\nContent-Type: " + declaredType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8);
        byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8);
        byte[] body = new byte[head.length + content.length + tail.length];
        System.arraycopy(head, 0, body, 0, head.length);
        System.arraycopy(content, 0, body, head.length, content.length);
        System.arraycopy(tail, 0, body, head.length + content.length, tail.length);
        return request.header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .PUT(HttpRequest.BodyPublishers.ofByteArray(body));
    }

    /** A GET whose answer is not text; keeps no cookies. */
    public HttpResponse<byte[]> getBytes(String path) {
        try {
            return http.send(request(path).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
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
