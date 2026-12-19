package com.orchestragent.domain.workspace.enums;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import java.util.Arrays;
import java.util.Locale;

/** A member's role in a workspace. Who may do what with it is {@code MemberPolicy}. */
public enum Role {
    OWNER, ADMIN, MEMBER;

    /** The name used in the API and the database. */
    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Role of(String code) {
        return Arrays.stream(values()).filter(r -> r.code().equals(code)).findFirst()
                .orElseThrow(() -> new DomainException(ErrorKind.INVALID, "member.invalid_role",
                        "The role must be owner, admin or member."));
    }
}
