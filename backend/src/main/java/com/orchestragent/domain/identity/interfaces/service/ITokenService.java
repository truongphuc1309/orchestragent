package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.valueobject.IAccessCheck;
import com.orchestragent.domain.identity.valueobject.TokenClaims;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Optional;
import java.util.UUID;

/**
 * Issues, checks, rotates and revokes sign-in tokens (OpenSpec change google-sign-in, design D2, D4, D5, D6).
 * Every check consults the revocation list; when it cannot answer, the request is refused (fail closed).
 */
public interface ITokenService {

    /** A new sign-in: a new family. */
    TokenPair issueForBrowser(UserId userId);

    /** A pair for a machine, in the given family (the one recorded in its machines row). */
    TokenPair issueForMachine(UserId userId, UUID familyId, UUID machineRowId);

    /** Checks the access token of a request for the given audience. */
    IAccessCheck checkAccess(String token, Audience audience);

    /**
     * Rotates a refresh token (design D5): only one request may rotate a given token; a second one within the
     * allowance is told it was superseded; any later use is a replay and revokes the whole family.
     */
    TokenPair refresh(String refreshToken, Audience audience);

    /** Browser sign-out: both tokens stop working at once. Tokens that are not ours are ignored. */
    void signOut(String accessToken, String refreshToken);

    /**
     * Reads a refresh token of this audience whatever its expiry (used by logout and by login with the previous
     * token, which must work even after the token expired).
     */
    Optional<TokenClaims> readRefresh(String refreshToken, Audience audience);

    void revokeFamily(UUID familyId);

    void revokeToken(TokenClaims claims);
}
