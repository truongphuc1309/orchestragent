package com.orchestragent.presentation.web.identity.request;

/** A field that is absent or null stays as it is. */
public record UpdateProfileRequest(String displayName, String bio) {
}
