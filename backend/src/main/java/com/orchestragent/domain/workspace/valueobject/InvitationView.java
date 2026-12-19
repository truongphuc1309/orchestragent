package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.workspace.entity.Invitation;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.enums.InvitationOutlook;
import java.util.Objects;

/** An invitation as the invited person sees it: which workspace, how many people are in it, what the page can offer. */
public record InvitationView(Invitation invitation, Workspace workspace, int memberCount, InvitationOutlook outlook) {

    public InvitationView {
        Objects.requireNonNull(invitation);
        Objects.requireNonNull(workspace);
        Objects.requireNonNull(outlook);
    }
}
