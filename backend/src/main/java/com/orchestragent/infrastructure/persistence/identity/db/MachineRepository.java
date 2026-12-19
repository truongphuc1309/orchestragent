package com.orchestragent.infrastructure.persistence.identity.db;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * The domain {@link IMachineRepository} on Spring Data JPA. Each method joins the caller's transaction, or opens its
 * own (the row lock of {@link #connect} and the modifying queries need one).
 */
@Repository
@Transactional
class MachineRepository implements IMachineRepository {

    private final IMachineJpaRepository rows;
    private final CurrentActor actor;

    MachineRepository(IMachineJpaRepository rows, CurrentActor actor) {
        this.rows = rows;
        this.actor = actor;
    }

    @Override
    public Connected connect(UserId userId, UUID machineId, String hostname, String os, String cliVersion,
                             UUID familyId, Instant now) {
        Optional<UUID> replaced = rows.lockByUserAndMachine(userId.value(), machineId).map(MachineEntity::familyId);
        // The CLI asks without a signed-in caller, but the person approved it: the change is theirs.
        rows.upsert(IdUtil.newV7(), userId.value(), machineId, hostname, os, cliVersion, familyId, now,
                userId.toString());
        Machine saved = rows.findByUserIdAndMachineId(userId.value(), machineId).map(MachineEntity::toDomain)
                .orElseThrow();
        return new Connected(saved, replaced);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Machine> findById(UUID id) {
        return rows.findById(id).map(MachineEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Machine> findByFamily(UUID familyId) {
        return rows.findByFamilyId(familyId).map(MachineEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Machine> listByUser(UserId userId) {
        return rows.findByUserIdOrderByConnectedAtDesc(userId.value()).stream().map(MachineEntity::toDomain).toList();
    }

    @Override
    public boolean touch(UUID id, UUID familyId, Instant now) {
        return rows.touch(id, familyId, now, actor.id()) == 1;
    }

    @Override
    public void delete(UUID id) {
        rows.deleteById(id);
    }
}
