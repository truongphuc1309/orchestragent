package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.workspace.enums.Role;
import java.util.Objects;

/** One address to invite, with the role it will have. */
public record NewInvitation(InvitedEmail email, Role role) {

    public NewInvitation {
        Objects.requireNonNull(email);
        Objects.requireNonNull(role);
    }
}
