package com.orchestragent.infrastructure.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * SMTP server and sender ({@code orchestragent.mail.*} from {@code SMTP_*} and {@code MAIL_FROM}). Without a user name
 * the server is used without authentication, as Mailpit is in development.
 */
@ConfigurationProperties("orchestragent.mail")
public record MailProperties(String host, int port, String username, String password, boolean starttls, String from) {

    public MailProperties {
        host = host == null || host.isBlank() ? "localhost" : host.strip();
        port = port == 0 ? 1025 : port;
        username = username == null ? "" : username.strip();
        password = password == null ? "" : password;
        from = from == null || from.isBlank() ? "Orchestragent <no-reply@localhost>" : from.strip();
    }

    boolean authenticates() {
        return !username.isEmpty();
    }
}
