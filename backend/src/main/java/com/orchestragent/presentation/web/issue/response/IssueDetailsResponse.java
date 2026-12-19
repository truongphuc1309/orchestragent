package com.orchestragent.presentation.web.issue.response;

import java.util.List;

/** What the page of one issue shows; the events are the oldest first. */
public record IssueDetailsResponse(IssueResponse issue, String description, List<IssueEventResponse> events) {
}
