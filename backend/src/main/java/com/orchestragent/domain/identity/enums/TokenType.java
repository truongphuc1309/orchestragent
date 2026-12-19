package com.orchestragent.domain.identity.enums;

import java.util.Optional;

/** An access token is never accepted as a refresh token, and back. */
public enum TokenType {
    ACCESS("access"),
    REFRESH("refresh");

    private final String wire;

    TokenType(String wire) {
        this.wire = wire;
    }

    public String wire() {
        return wire;
    }

    public static Optional<TokenType> fromWire(String value) {
        for (TokenType t : values()) {
            if (t.wire.equals(value)) {
                return Optional.of(t);
            }
        }
        return Optional.empty();
    }
}
