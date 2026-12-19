package com.orchestragent.domain.identity.valueobject;

import java.util.Locale;
import java.util.Objects;

/** What a completed Google sign-in tells us. Google's own tokens are not kept. */
public record GoogleIdentity(String subject, String email, boolean emailVerified, String name) {

    public GoogleIdentity {
        if (subject == null || subject.isBlank()) {
            throw new IllegalArgumentException("Google subject is missing");
        }
        email = email == null ? "" : email.trim();
        name = name == null ? "" : name.trim();
    }

    /** The display name to use: Google's name, else the part of the email before the at sign. */
    public String displayName() {
        if (!name.isEmpty()) {
            return name.length() > 100 ? name.substring(0, 100) : name;
        }
        int at = email.indexOf('@');
        return at > 0 ? email.substring(0, at) : email;
    }

    public String emailDomain() {
        int at = email.lastIndexOf('@');
        return at < 0 ? "" : email.substring(at + 1).toLowerCase(Locale.ROOT);
    }

    public boolean hasUsableEmail() {
        return emailVerified && email.indexOf('@') > 0 && !emailDomain().isEmpty();
    }

    @Override
    public String toString() {
        return "GoogleIdentity[subject=" + Objects.hashCode(subject) + "]";
    }
}
