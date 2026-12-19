package com.orchestragent.presentation.web.issue.response;

import java.util.UUID;

/** The status an issue has. */
public record IssueStatusResponse(UUID id, String name, String color, String category) {
}
