package com.orchestragent.infrastructure.persistence.identity.db;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of identity.machines; used only by {@link MachineRepository}. */
interface IMachineJpaRepository extends JpaRepository<MachineEntity, UUID> {

    /** Locks the person's row of this machine, so two logins of one machine cannot both read the old family. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from MachineEntity m where m.userId = :userId and m.machineId = :machineId")
    Optional<MachineEntity> lockByUserAndMachine(@Param("userId") UUID userId, @Param("machineId") UUID machineId);

    Optional<MachineEntity> findByUserIdAndMachineId(UUID userId, UUID machineId);

    Optional<MachineEntity> findByFamilyId(UUID familyId);

    List<MachineEntity> findByUserIdOrderByConnectedAtDesc(UUID userId);

    /** Inserts the machine's row or gives the existing one the new details and family, in one statement. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO identity.machines (id, user_id, machine_id, hostname, os, cli_version, fid, connected_at,
                                           last_seen_at, created_at, created_by, updated_at, updated_by)
            VALUES (:id, :userId, :machineId, :hostname, :os, :cliVersion, :fid, :now, :now, :now, :by, :now, :by)
            ON CONFLICT (user_id, machine_id) DO UPDATE
               SET hostname = EXCLUDED.hostname, os = EXCLUDED.os, cli_version = EXCLUDED.cli_version,
                   fid = EXCLUDED.fid, connected_at = EXCLUDED.connected_at, last_seen_at = EXCLUDED.last_seen_at,
                   updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by""",
            nativeQuery = true)
    int upsert(@Param("id") UUID id, @Param("userId") UUID userId, @Param("machineId") UUID machineId,
               @Param("hostname") String hostname, @Param("os") String os, @Param("cliVersion") String cliVersion,
               @Param("fid") UUID familyId, @Param("now") Instant now, @Param("by") String by);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update MachineEntity m set m.lastSeenAt = :now, m.updatedAt = :now, m.updatedBy = :by
            where m.id = :id and m.familyId = :familyId""")
    int touch(@Param("id") UUID id, @Param("familyId") UUID familyId, @Param("now") Instant now,
              @Param("by") String by);
}
