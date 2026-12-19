package com.orchestragent.presentation.web.issue.request;

/** A missing (null) field stays as it is; an empty description clears it. */
public record EditProjectRequest(String name, String description) {
}
