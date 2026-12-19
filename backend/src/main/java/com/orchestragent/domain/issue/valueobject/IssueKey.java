package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.issue.exception.IssueFailures;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** How people name an issue: the key of its project and its number there ({@code WEB-12}). Never changes. */
public record IssueKey(ProjectKey project, int number) {

    private static final Pattern SHAPE = Pattern.compile("([A-Z]{2,10})-([1-9][0-9]{0,8})");

    public IssueKey {
        Objects.requireNonNull(project);
        if (number < 1) {
            throw new IllegalArgumentException("The number of an issue starts at 1.");
        }
    }

    /** The key in an address, in any case. Text that cannot be a key names no issue, so it is "not found". */
    public static IssueKey inAddress(String text) {
        Matcher key = SHAPE.matcher(text == null ? "" : text.toUpperCase(Locale.ROOT));
        if (!key.matches()) {
            throw IssueFailures.issueNotFound();
        }
        return new IssueKey(new ProjectKey(key.group(1)), Integer.parseInt(key.group(2)));
    }

    public String value() {
        return project.value() + "-" + number;
    }

    @Override
    public String toString() {
        return value();
    }
}
