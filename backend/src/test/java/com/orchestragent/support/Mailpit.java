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
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Reads the emails the server sent, from the Mailpit container's API. */
public final class Mailpit {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private static final Pattern INVITATION_LINK = Pattern.compile("https?://\\S+/invitations/([0-9a-f-]{36})");

    private Mailpit() {
    }

    public record Email(String subject, String from, String text, String html) {

        /** The invitation ID in the email's link. */
        public String invitationId() {
            Matcher m = INVITATION_LINK.matcher(text);
            if (!m.find()) {
                throw new IllegalStateException("No invitation link in: " + text);
            }
            return m.group(1);
        }
    }

    /** Every email sent to this address, oldest first. */
    public static List<Email> to(String address) {
        JsonNode found = get("/api/v1/search?query=" + URLEncoder.encode("to:\"" + address + "\"", StandardCharsets.UTF_8));
        List<Email> emails = new ArrayList<>();
        for (JsonNode summary : found.path("messages")) {
            JsonNode message = get("/api/v1/message/" + summary.path("ID").asString());
            emails.add(new Email(message.path("Subject").asString(), message.path("From").path("Address").asString(),
                    message.path("Text").asString(), message.path("HTML").asString()));
        }
        return emails.reversed();
    }

    public static void pause() {
        var mailpit = TestcontainersConfiguration.MAILPIT;
        mailpit.getDockerClient().pauseContainerCmd(mailpit.getContainerId()).exec();
    }

    public static void resume() {
        var mailpit = TestcontainersConfiguration.MAILPIT;
        mailpit.getDockerClient().unpauseContainerCmd(mailpit.getContainerId()).exec();
    }

    private static JsonNode get(String path) {
        var mailpit = TestcontainersConfiguration.MAILPIT;
        URI uri = URI.create("http://" + mailpit.getHost() + ":" + mailpit.getMappedPort(8025) + path);
        try {
            HttpResponse<String> r = HTTP.send(HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(10)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            if (r.statusCode() != 200) {
                throw new IllegalStateException("Mailpit answered " + r.statusCode() + " to " + path);
            }
            return JSON.readTree(r.body());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
