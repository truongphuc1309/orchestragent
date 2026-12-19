package com.orchestragent.presentation.web.issue.response;

import java.util.List;

/** {@code more}: other issues match too, but a list is limited. */
public record IssueListResponse(List<IssueResponse> issues, boolean more) {
}
