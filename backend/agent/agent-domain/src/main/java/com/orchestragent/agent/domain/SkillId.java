package com.orchestragent.agent.domain;

import com.orchestragent.shared.id.Identifier;
import com.orchestragent.shared.id.UuidV7;
import java.util.Objects;
import java.util.UUID;

public record SkillId(UUID value) implements Identifier {

    public SkillId {
        Objects.requireNonNull(value, "value");
    }

    public static SkillId generate() {
        return new SkillId(UuidV7.next());
    }
}
