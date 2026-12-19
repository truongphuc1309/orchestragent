package com.orchestragent.domain.identity.valueobject;

/** The result of a successful exchange: the tokens, for the CLI only, and the account email. */
public record MachineLogin(TokenPair tokens, String email) {

    @Override
    public String toString() {
        return "MachineLogin[]";
    }
}
