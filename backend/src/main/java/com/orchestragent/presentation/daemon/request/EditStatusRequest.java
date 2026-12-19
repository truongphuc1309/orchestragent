package com.orchestragent.presentation.daemon.request;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. A missing (null) field stays as it is. */
public record EditStatusRequest(String name, String color, String category) {
}
