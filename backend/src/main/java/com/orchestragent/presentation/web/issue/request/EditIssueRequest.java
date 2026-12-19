package com.orchestragent.presentation.web.issue.request;

import java.util.UUID;
import tools.jackson.databind.JsonNode;

/**
 * A missing value stays as it is. {@code assigneeId} is raw JSON because missing (a Java null) and null (nobody, a JSON
 * null) differ there; an Optional would be empty for both, and every edit would unassign the issue.
 */
public record EditIssueRequest(String title, String description, UUID statusId, String priority, JsonNode assigneeId) {
}
