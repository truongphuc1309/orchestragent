package com.orchestragent.presentation.web.issue.response;

/** The project an issue belongs to. */
public record IssueProjectResponse(String key, String name, boolean archived) {
}
