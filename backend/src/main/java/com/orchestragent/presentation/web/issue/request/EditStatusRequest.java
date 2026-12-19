package com.orchestragent.presentation.web.issue.request;

/** A missing (null) field stays as it is. */
public record EditStatusRequest(String name, String color, String category) {
}
