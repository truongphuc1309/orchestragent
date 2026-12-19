package com.orchestragent.presentation.web.issue.request;

import java.util.UUID;

/** {@code project} is its key. Everything but project and title may be missing. */
public record CreateIssueRequest(String project, String title, String description, UUID statusId, String priority,
                                 UUID assigneeId) {
}
