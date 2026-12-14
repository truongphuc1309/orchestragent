package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.identity.valueobject.Whoami;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.List;
import java.util.UUID;

/** Connected machines: listing, disconnecting, orchestragent logout and whoami. */
public interface IMachineService {

    List<Machine> list(UserId owner);

    /** Disconnects one of the person's own machines; another account's machine does not exist for them. */
    void disconnect(UserId owner, UUID machineRowId);

    /** orchestragent logout: works with an expired token too; an unknown token is ignored. */
    void logout(String refreshToken);

    Whoami whoami(UserId userId, UUID machineRowId);
}
