package com.orchestragent.infrastructure.persistence;

import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import org.springframework.stereotype.Component;

/** Who changes a row, for created_by and updated_by: the signed-in caller, or the system when nobody is signed in. */
@Component
public class CurrentActor {

    public static final String SYSTEM = "system";

    private final ICurrentUser currentUser;

    public CurrentActor(ICurrentUser currentUser) {
        this.currentUser = currentUser;
    }

    /** The caller's user ID, or {@link #SYSTEM}. */
    public String id() {
        return currentUser.caller().map(caller -> caller.userId().toString()).orElse(SYSTEM);
    }
}
