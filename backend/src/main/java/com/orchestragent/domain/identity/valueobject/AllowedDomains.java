package com.orchestragent.domain.identity.valueobject;

import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** Email domains that may sign in. Empty means any Google account. */
public final class AllowedDomains {

    private final Set<String> domains;

    private AllowedDomains(Set<String> domains) {
        this.domains = domains;
    }

    /** Parses a comma-separated list such as {@code "company.com, Example.org"}; blanks are ignored. */
    public static AllowedDomains parse(String list) {
        if (list == null) {
            return new AllowedDomains(Set.of());
        }
        return new AllowedDomains(Arrays.stream(list.split(","))
                .map(d -> d.trim().toLowerCase(Locale.ROOT))
                .map(d -> d.startsWith("@") ? d.substring(1) : d)
                .filter(d -> !d.isEmpty())
                .collect(Collectors.toUnmodifiableSet()));
    }

    public boolean isUnrestricted() {
        return domains.isEmpty();
    }

    /** Whether an account with this email may sign in; the domain is compared ignoring case. */
    public boolean allows(String email) {
        if (domains.isEmpty()) {
            return true;
        }
        if (email == null) {
            return false;
        }
        int at = email.lastIndexOf('@');
        return at > 0 && domains.contains(email.substring(at + 1).trim().toLowerCase(Locale.ROOT));
    }
}
