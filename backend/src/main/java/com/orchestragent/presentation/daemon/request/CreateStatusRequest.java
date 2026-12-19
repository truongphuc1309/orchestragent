package com.orchestragent.presentation.daemon.request;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record CreateStatusRequest(String name, String color, String category) {
}
