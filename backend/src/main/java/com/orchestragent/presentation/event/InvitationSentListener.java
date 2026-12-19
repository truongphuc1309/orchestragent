package com.orchestragent.presentation.event;

import com.orchestragent.domain.workspace.interfaces.service.IInvitationService;
import com.orchestragent.domain.workspace.valueobject.InvitationSent;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Sends the invitation email after the commit. A failure leaves the publication incomplete, to be tried again. */
@Component
class InvitationSentListener {

    private final IInvitationService invitations;

    InvitationSentListener(IInvitationService invitations) {
        this.invitations = invitations;
    }

    @ApplicationModuleListener
    void on(InvitationSent event) {
        invitations.deliver(event.invitationId(), event.sentAt());
    }
}
