package com.orchestragent.domain.identity.valueobject;

/** A freshly issued access and refresh token, with their claims (never logged: see toString). */
public record TokenPair(String accessToken, TokenClaims access, String refreshToken, TokenClaims refresh) {

    @Override
    public String toString() {
        return "TokenPair[family=" + access.familyId() + "]";
    }
}
