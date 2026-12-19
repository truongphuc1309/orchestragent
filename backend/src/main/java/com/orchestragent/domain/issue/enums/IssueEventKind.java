package com.orchestragent.domain.issue.enums;

import java.util.Locale;

/** What a line of an issue's activity is about. */
public enum IssueEventKind {
    STATUS, ASSIGNEE;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }
}
