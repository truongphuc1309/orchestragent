package com.orchestragent.domain.identity.interfaces.repository;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IMachineRepository {

    /**
     * Connects a machine: inserts the row of {@code (userId, machineId)} or, when the person connected this machine
     * before, gives it the new details and family. Returns the saved row and the family it replaced, if any.
     */
    Connected connect(UserId userId, UUID machineId, String hostname, String os, String cliVersion, UUID familyId,
                      Instant now);

    Optional<Machine> findById(UUID id);

    Optional<Machine> findByFamily(UUID familyId);

    List<Machine> listByUser(UserId userId);

    /** Records a refresh of the machine's tokens; false when the row is gone. */
    boolean touch(UUID id, UUID familyId, Instant now);

    void delete(UUID id);

    record Connected(Machine machine, Optional<UUID> replacedFamily) {
    }
}
