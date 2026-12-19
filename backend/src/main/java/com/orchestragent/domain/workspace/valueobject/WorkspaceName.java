package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** A workspace's name: one line of 1 to 100 characters, without spaces at the ends. */
public record WorkspaceName(String value) {

    public static final int MAX_LENGTH = 100;

    public WorkspaceName {
        value = value == null ? "" : value.strip();
        if (value.isEmpty()) {
            throw new DomainException(ErrorKind.INVALID, "workspace.name_required", "Workspace name is required.");
        }
        if (value.length() > MAX_LENGTH) {
            throw new DomainException(ErrorKind.INVALID, "workspace.name_too_long",
                    "Workspace name must be at most " + MAX_LENGTH + " characters.");
        }
        if (value.chars().anyMatch(Character::isISOControl)) {
            throw new DomainException(ErrorKind.INVALID, "workspace.name_invalid",
                    "Workspace name must be one line without control characters.");
        }
    }
}
