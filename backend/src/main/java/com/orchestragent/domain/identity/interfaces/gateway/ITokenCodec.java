package com.orchestragent.domain.identity.interfaces.gateway;

import com.orchestragent.domain.identity.valueobject.TokenClaims;

/** Signs and reads sign-in tokens. Reading checks the signature and the issuer; expiry is the caller's business. */
public interface ITokenCodec {

    String encode(TokenClaims claims);

    /** The claims of a token this server signed, expired or not; empty for anything else. */
    java.util.Optional<TokenClaims> decode(String token);
}
