package com.orchestragent.infrastructure.mail;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.InvitationEmail;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class InvitationMailerTest {

    private static InvitationEmail email(String workspace, String inviter, Role role) {
        return new InvitationEmail(new InvitedEmail("lena@acme.dev"), workspace, inviter, role,
                "http://localhost:5173/invitations/0190d5a2-7c3e-7000-8000-000000000001",
                Instant.parse("2026-12-08T10:00:00Z"));
    }

    @Test
    void theTextSaysWhoInvitedWhereAsWhatWithWhichAccountUntilWhen() {
        String text = InvitationMailer.text(email("Acme", "Ana Silva", Role.MEMBER));
        assertThat(text).contains("Ana Silva invited you to join Acme on Orchestragent as a member.")
                .contains("Join Acme: http://localhost:5173/invitations/0190d5a2-7c3e-7000-8000-000000000001")
                .contains("Sign in with Google as lena@acme.dev. The invitation expires on December 8, 2026.");
        assertThat(InvitationMailer.text(email("Acme", "Ana", Role.ADMIN))).contains("as an admin.");
        assertThat(InvitationMailer.subject(email("Acme", "Ana Silva", Role.MEMBER)))
                .isEqualTo("Ana Silva invited you to Acme on Orchestragent");
    }

    @Test
    void namesChosenByPeopleAreEscapedInTheHtml() {
        String html = InvitationMailer.html(email("<script>alert(1)</script>", "Ana \"<b>\" & co", Role.MEMBER));
        assertThat(html).doesNotContain("<script>").doesNotContain("<b>")
                .contains("&lt;script&gt;alert(1)&lt;/script&gt;")
                .contains("Ana &quot;&lt;b&gt;&quot; &amp; co");
    }

    @Test
    void aNameWithALineBreakStaysOnTheSubjectLine() {
        assertThat(InvitationMailer.subject(email("Acme\r\nBcc: x@evil.example", "Ana", Role.MEMBER)))
                .doesNotContain("\n").doesNotContain("\r");
    }
}
