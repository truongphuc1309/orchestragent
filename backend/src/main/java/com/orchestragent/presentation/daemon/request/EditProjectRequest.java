package com.orchestragent.presentation.daemon.request;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. A missing (null) field stays as it is; an empty description clears it. */
public record EditProjectRequest(String name, String description) {
}
