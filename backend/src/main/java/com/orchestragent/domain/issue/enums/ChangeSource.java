package com.orchestragent.domain.issue.enums;

import java.util.Locale;

/** Where a person made a change: in the web app or with the orchestragent program. */
public enum ChangeSource {
    WEB, CLI;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }
}
