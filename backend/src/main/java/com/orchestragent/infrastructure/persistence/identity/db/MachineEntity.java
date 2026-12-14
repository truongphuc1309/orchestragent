package com.orchestragent.infrastructure.persistence.identity.db;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Row of identity.machines. {@code fid} is the family of the machine's current tokens. */
@Entity
@Table(schema = "identity", name = "machines")
class MachineEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "machine_id", nullable = false, updatable = false)
    private UUID machineId;

    @Column(name = "hostname", nullable = false)
    private String hostname;

    @Column(name = "os", nullable = false)
    private String os;

    @Column(name = "cli_version", nullable = false)
    private String cliVersion;

    @Column(name = "fid", nullable = false, unique = true)
    private UUID familyId;

    @Column(name = "connected_at", nullable = false)
    private Instant connectedAt;

    @Column(name = "last_seen_at", nullable = false)
    private Instant lastSeenAt;

    protected MachineEntity() {
    }

    UUID familyId() {
        return familyId;
    }

    Machine toDomain() {
        return new Machine(id, new UserId(userId), machineId, hostname, os, cliVersion, familyId, connectedAt,
                lastSeenAt);
    }
}
