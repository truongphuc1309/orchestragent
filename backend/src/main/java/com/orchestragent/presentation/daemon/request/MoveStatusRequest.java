package com.orchestragent.presentation.daemon.request;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. {@code up} or {@code down}, one place inside the category. */
public record MoveStatusRequest(String direction) {
}
