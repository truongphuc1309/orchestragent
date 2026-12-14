package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.IMachineService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.valueobject.Whoami;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/** Connected machines: listing, disconnecting, orchestragent logout and whoami. */
public class MachineService implements IMachineService {

    private final IMachineRepository machines;
    private final IUserRepository users;
    private final ITokenService tokens;

    public MachineService(IMachineRepository machines, IUserRepository users, ITokenService tokens) {
        this.machines = machines;
        this.users = users;
        this.tokens = tokens;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Machine> list(UserId owner) {
        return machines.listByUser(owner);
    }

    @Override
    @Transactional
    public void disconnect(UserId owner, UUID machineRowId) {
        Machine machine = machines.findById(machineRowId)
                .filter(m -> m.userId().equals(owner))
                .orElseThrow(() -> new DomainException(ErrorKind.NOT_FOUND, "machine.not_found", "No such machine."));
        tokens.revokeFamily(machine.familyId());
        machines.delete(machine.id());
    }

    @Override
    @Transactional
    public void logout(String refreshToken) {
        tokens.readRefresh(refreshToken, Audience.MACHINE).ifPresent(claims -> {
            tokens.revokeFamily(claims.familyId());
            machines.findByFamily(claims.familyId()).ifPresent(m -> machines.delete(m.id()));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public Whoami whoami(UserId userId, UUID machineRowId) {
        User user = users.findById(userId).orElseThrow(AuthFailures::unauthenticated);
        Machine machine = machines.findById(machineRowId)
                .filter(m -> m.userId().equals(userId))
                .orElseThrow(AuthFailures::unauthenticated);
        return new Whoami(user, machine);
    }
}
