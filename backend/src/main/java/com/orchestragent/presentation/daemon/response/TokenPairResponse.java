package com.orchestragent.presentation.daemon.response;

import com.orchestragent.domain.identity.valueobject.TokenPair;
import java.time.Instant;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record TokenPairResponse(String accessToken, String refreshToken, Instant accessExpiresAt,
                                Instant refreshExpiresAt, String email) {
    public static TokenPairResponse of(TokenPair pair, String email) {
        return new TokenPairResponse(pair.accessToken(), pair.refreshToken(), pair.access().expiresAt(),
                pair.refresh().expiresAt(), email);
    }

    @Override
    public String toString() {
        return "TokenPairResponse[]";
    }
}
