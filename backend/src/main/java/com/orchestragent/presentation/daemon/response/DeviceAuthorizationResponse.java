package com.orchestragent.presentation.daemon.response;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record DeviceAuthorizationResponse(String deviceCode, String userCode, String verificationUri,
                                          String verificationUriComplete, long expiresIn, long interval) {
    @Override
    public String toString() {
        return "DeviceAuthorizationResponse[userCode=" + userCode + "]";
    }
}
