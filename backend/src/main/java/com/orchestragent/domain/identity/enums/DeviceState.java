package com.orchestragent.domain.identity.enums;

import java.util.Locale;

public enum DeviceState {
    PENDING, APPROVED, DENIED;

    public String wire() {
        return name().toLowerCase(Locale.ROOT);
    }
}
