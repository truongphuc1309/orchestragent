package com.orchestragent.domain.workspace.interfaces.gateway;

import com.orchestragent.domain.workspace.valueobject.InvitationEmail;

/** Sends invitation emails. Throws when the mail server does not take the email, so the event is tried again. */
public interface IInvitationMailer {

    void send(InvitationEmail email);
}
