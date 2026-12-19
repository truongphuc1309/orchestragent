package com.orchestragent.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser.Caller;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CurrentActorTest {

    @Test
    void aSignedInCallerIsNamedByTheirUserId() {
        UUID id = UUID.randomUUID();
        var actor = new CurrentActor(() -> Optional.of(new Caller(new UserId(id), null, Instant.EPOCH)));
        assertThat(actor.id()).isEqualTo(id.toString());
    }

    @Test
    void withoutACallerTheSystemActs() {
        assertThat(new CurrentActor(Optional::empty).id()).isEqualTo("system");
    }
}
