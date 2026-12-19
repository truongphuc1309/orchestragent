package com.orchestragent.presentation.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.interfaces.service.IInvitationService;
import com.orchestragent.domain.workspace.interfaces.service.IWorkspaceService;
import com.orchestragent.domain.workspace.valueobject.InvitationSent;
import com.orchestragent.domain.workspace.valueobject.InvitedEmail;
import com.orchestragent.domain.workspace.valueobject.NewInvitation;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Mailpit;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

/** The invitation email goes out after the commit, again after a resend, and later when the mail server was down. */
class InvitationSentListenerIT extends IntegrationTest {

    @Autowired
    IUserRepository users;

    @Autowired
    IWorkspaceService workspaces;

    @Autowired
    IInvitationService invitations;

    @Autowired
    ApplicationEventPublisher events;

    @Autowired
    TransactionTemplate transactions;

    private UserId ana;
    private WorkspaceId acme;

    @BeforeEach
    void setUp() {
        ana = users.save(new User(new UserId(IdUtil.newV7()), "sub-" + UUID.randomUUID(), "ana@acme.dev", "Ana Silva",
                Instant.now())).id();
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            key.append((char) ('A' + ThreadLocalRandom.current().nextInt(26)));
        }
        acme = workspaces.create(ana, new WorkspaceName("Acme <Labs>"), new WorkspaceKey(key.toString())).workspace().id();
    }

    private static String address() {
        return "invited-" + UUID.randomUUID() + "@acme.dev";
    }

    private Invitation invite(String email) {
        return invitations.invite(ana, acme, List.of(new NewInvitation(new InvitedEmail(email), Role.MEMBER))).getFirst();
    }

    private static List<Mailpit.Email> arrived(String address, int count) {
        return await().atMost(Duration.ofSeconds(60)).until(() -> Mailpit.to(address), list -> list.size() >= count);
    }

    @Test
    void theEmailOfAnInvitationArrivesWithItsLink() {
        String sam = address();
        Invitation invitation = invite(sam);
        Mailpit.Email email = arrived(sam, 1).getFirst();
        assertThat(email.subject()).isEqualTo("Ana Silva invited you to Acme <Labs> on Orchestragent");
        assertThat(email.from()).isEqualTo("no-reply@test.example");
        assertThat(email.invitationId()).isEqualTo(invitation.id().toString());
        assertThat(email.text()).contains("http://localhost:5173/invitations/" + invitation.id());
        assertThat(email.html()).contains("Acme &lt;Labs&gt;").doesNotContain("Acme <Labs>");
    }

    @Test
    void aResendSendsASecondEmail() {
        String sam = address();
        Invitation invitation = invite(sam);
        arrived(sam, 1);
        clock.advance(Duration.ofMinutes(5));
        invitations.resend(ana, acme, invitation.id());
        assertThat(arrived(sam, 2)).hasSize(2);
    }

    @Test
    void anEmailCreatedWhileTheMailServerIsDownArrivesAfterItIsBack() {
        String sam = address();
        Mailpit.pause();
        try {
            invite(sam);
            // The listener needs its SMTP timeouts to fail; give it the time.
            await().pollDelay(Duration.ofSeconds(12)).atMost(Duration.ofSeconds(20)).until(() -> true);
        } finally {
            Mailpit.resume();
        }
        assertThat(arrived(sam, 1)).hasSize(1);
    }

    @Test
    void aRedeliveredOldEventSendsNothing() {
        String sam = address();
        Invitation invitation = invite(sam);
        arrived(sam, 1);
        clock.advance(Duration.ofMinutes(5));
        Invitation again = invitations.resend(ana, acme, invitation.id());
        arrived(sam, 2);
        // The first sending's event, handed to the listener again (as a resubmission would), and one of a revoked one.
        transactions.executeWithoutResult(s -> events.publishEvent(new InvitationSent(invitation.id(),
                invitation.sentAt())));
        String jo = address();
        Invitation revoked = invite(jo);
        arrived(jo, 1);
        invitations.revoke(ana, acme, revoked.id());
        transactions.executeWithoutResult(s -> events.publishEvent(new InvitationSent(revoked.id(), revoked.sentAt())));
        await().pollDelay(Duration.ofSeconds(3)).until(() -> true);
        assertThat(Mailpit.to(sam)).hasSize(2);
        assertThat(Mailpit.to(jo)).hasSize(1);
        assertThat(again.sentAt()).isAfter(invitation.sentAt());
    }
}
