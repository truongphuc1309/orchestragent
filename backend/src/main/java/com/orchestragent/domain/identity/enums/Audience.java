package com.orchestragent.domain.identity.enums;

import java.util.Optional;

/** Which client a token belongs to. A web token is never accepted on the daemon API, and back. */
public enum Audience {
    WEB("web"),
    MACHINE("machine");

    private final String wire;

    Audience(String wire) {
        this.wire = wire;
    }

    public String wire() {
        return wire;
    }

    public static Optional<Audience> fromWire(String value) {
        for (Audience a : values()) {
            if (a.wire.equals(value)) {
                return Optional.of(a);
            }
        }
        return Optional.empty();
    }
}
