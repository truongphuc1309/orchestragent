package com.orchestragent.domain.issue.valueobject;

import java.util.List;

/** The issues of a list, the newest update first. {@code more}: others match too but are over the limit. */
public record IssueList(List<IssueView> issues, boolean more) {
}
