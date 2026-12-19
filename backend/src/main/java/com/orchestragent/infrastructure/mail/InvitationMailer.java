package com.orchestragent.infrastructure.mail;

import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.gateway.IInvitationMailer;
import com.orchestragent.domain.workspace.valueobject.InvitationEmail;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/**
 * The invitation email: plain text plus a small HTML part. The workspace and inviter names are chosen by people, so
 * every value is escaped before it goes into the HTML; the text part needs no escaping. Never logs the link.
 */
@Component
class InvitationMailer implements IInvitationMailer {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("MMMM d, yyyy", Locale.ENGLISH)
            .withZone(ZoneOffset.UTC);

    private final JavaMailSender sender;
    private final MailProperties properties;

    InvitationMailer(JavaMailSender sender, MailProperties properties) {
        this.sender = sender;
        this.properties = properties;
    }

    @Override
    public void send(InvitationEmail email) {
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(properties.from());
            helper.setTo(email.to().value());
            helper.setSubject(subject(email));
            helper.setText(text(email), html(email));
            sender.send(message);
        } catch (MessagingException e) {
            throw new IllegalStateException("The invitation email could not be built", e);
        } catch (MailException e) {
            throw new IllegalStateException("The mail server did not take the invitation email", e);
        }
    }

    static String subject(InvitationEmail email) {
        return oneLine(email.inviterName()) + " invited you to " + oneLine(email.workspaceName()) + " on Orchestragent";
    }

    static String text(InvitationEmail email) {
        return """
                %s invited you to join %s on Orchestragent as %s.

                Join %s: %s

                Sign in with Google as %s. The invitation expires on %s.

                If you did not expect this invitation, you can ignore this email.
                """.formatted(email.inviterName(), email.workspaceName(), article(email.role()), email.workspaceName(),
                email.link(), email.to().value(), DATE.format(email.expiresAt()));
    }

    static String html(InvitationEmail email) {
        String inviter = HtmlUtils.htmlEscape(email.inviterName());
        String workspace = HtmlUtils.htmlEscape(email.workspaceName());
        String link = HtmlUtils.htmlEscape(email.link());
        return """
                <!doctype html>
                <html><body style="font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color: #1f2933;">
                <p><strong>%s</strong> invited you to join <strong>%s</strong> on Orchestragent as %s.</p>
                <p><a href="%s" style="display: inline-block; padding: 8px 16px; background: #0b7a75; color: #ffffff;
                text-decoration: none; border-radius: 4px;">Join %s</a></p>
                <p>Sign in with Google as <strong>%s</strong>. The invitation expires on %s.</p>
                <p style="color: #616e7c;">If you did not expect this invitation, you can ignore this email.</p>
                </body></html>
                """.formatted(inviter, workspace, article(email.role()), link, workspace,
                HtmlUtils.htmlEscape(email.to().value()), DATE.format(email.expiresAt()));
    }

    private static String article(Role role) {
        return role == Role.ADMIN ? "an admin" : "a member";
    }

    /** A subject is one line: a name with a line break must not add mail headers. */
    private static String oneLine(String value) {
        return value.replaceAll("[\\r\\n]+", " ");
    }
}
