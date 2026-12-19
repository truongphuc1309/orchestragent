package com.orchestragent.presentation.daemon.request;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. {@code description} may be missing. */
public record CreateProjectRequest(String name, String key, String description) {
}
