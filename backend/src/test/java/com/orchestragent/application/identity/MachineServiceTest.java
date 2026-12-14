package com.orchestragent.application.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.identity.valueobject.IAccessCheck;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.support.IdentityFakes.FakeCodec;
import com.orchestragent.support.IdentityFakes.InMemoryMachines;
import com.orchestragent.support.IdentityFakes.InMemoryRevocations;
import com.orchestragent.support.IdentityFakes.InMemoryUsers;
import com.orchestragent.support.MutableClock;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MachineServiceTest {

    private final InMemoryMachines machines = new InMemoryMachines();
    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryRevocations revocations = new InMemoryRevocations();
    private final MutableClock clock = new MutableClock();
    private final TokenService tokens = new TokenService(new FakeCodec(), revocations, users, machines,
            () -> AllowedDomains.parse(""), clock, UUID::randomUUID);
    private final MachineService service = new MachineService(machines, users, tokens);
    private final User ada = users.add("sub-ada", "ada@example.com");
    private final User bob = users.add("sub-bob", "bob@example.com");

    private TokenPair connect(User user) {
        UUID family = UUID.randomUUID();
        var c = machines.connect(user.id(), UUID.randomUUID(), "h", "linux", "0.1.0", family, Instant.now());
        return tokens.issueForMachine(user.id(), family, c.machine().id());
    }

    @Test
    void disconnectingStopsBothTokensAndRemovesTheRow() {
        TokenPair pair = connect(ada);
        service.disconnect(ada.id(), pair.access().machineId());
        assertThat(machines.rows).isEmpty();
        assertThat(tokens.checkAccess(pair.accessToken(), Audience.MACHINE)).isInstanceOf(IAccessCheck.Refused.class);
    }

    @Test
    void anotherAccountsMachineDoesNotExistForYou() {
        TokenPair bobs = connect(bob);
        assertThatThrownBy(() -> service.disconnect(ada.id(), bobs.access().machineId()))
                .extracting("code").isEqualTo("machine.not_found");
        assertThat(machines.rows).hasSize(1);
        assertThat(revocations.families).isEmpty();
    }

    @Test
    void logoutRevokesTheFamilyAndForgetsTheMachineAndIgnoresGarbage() {
        TokenPair pair = connect(ada);
        service.logout("not-a-token");
        assertThat(machines.rows).hasSize(1);
        service.logout(pair.refreshToken());
        assertThat(machines.rows).isEmpty();
        assertThat(revocations.families).contains(pair.refresh().familyId());
    }

    @Test
    void whoamiNamesThePersonAndTheMachine() {
        TokenPair pair = connect(ada);
        var me = service.whoami(ada.id(), pair.access().machineId());
        assertThat(me.user().email()).isEqualTo("ada@example.com");
        assertThat(me.machine().hostname()).isEqualTo("h");
    }
}
