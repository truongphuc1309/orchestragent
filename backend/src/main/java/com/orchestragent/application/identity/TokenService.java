package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.RevocationReason;
import com.orchestragent.domain.identity.enums.TokenType;
import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.gateway.ITokenCodec;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.identity.interfaces.repository.IRevocationStore;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.identity.valueobject.IAccessCheck;
import com.orchestragent.domain.identity.valueobject.RevocationEntry;
import com.orchestragent.domain.identity.valueobject.TokenClaims;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Issues, checks, rotates and revokes sign-in tokens (OpenSpec change google-sign-in, design D2, D4, D5, D6).
 * Every check consults the revocation list; when it cannot answer, the request is refused (fail closed).
 */
public class TokenService implements ITokenService {

    private final ITokenCodec codec;
    private final IRevocationStore revocations;
    private final IUserRepository users;
    private final IMachineRepository machines;
    private final Supplier<AllowedDomains> allowedDomains;
    private final Clock clock;
    private final Supplier<UUID> ids;

    public TokenService(ITokenCodec codec, IRevocationStore revocations, IUserRepository users,
                        IMachineRepository machines,
                        Supplier<AllowedDomains> allowedDomains, Clock clock, Supplier<UUID> ids) {
        this.codec = codec;
        this.revocations = revocations;
        this.users = users;
        this.machines = machines;
        this.allowedDomains = allowedDomains;
        this.clock = clock;
        this.ids = ids;
    }

    @Override
    public TokenPair issueForBrowser(UserId userId) {
        return issue(userId, Audience.WEB, ids.get(), null);
    }

    @Override
    public TokenPair issueForMachine(UserId userId, UUID familyId, UUID machineRowId) {
        return issue(userId, Audience.MACHINE, familyId, machineRowId);
    }

    private TokenPair issue(UserId userId, Audience audience, UUID familyId, UUID machineRowId) {
        Instant now = clock.instant();
        TokenClaims access = TokenClaims.issue(userId, audience, TokenType.ACCESS, familyId, machineRowId, now, ids.get());
        TokenClaims refresh = TokenClaims.issue(userId, audience, TokenType.REFRESH, familyId, machineRowId, now, ids.get());
        return new TokenPair(codec.encode(access), access, codec.encode(refresh), refresh);
    }

    @Override
    public IAccessCheck checkAccess(String token, Audience audience) {
        Optional<TokenClaims> decoded = codec.decode(token);
        if (decoded.isEmpty() || !decoded.get().is(audience, TokenType.ACCESS)) {
            return new IAccessCheck.Refused();
        }
        TokenClaims claims = decoded.get();
        Instant now = clock.instant();
        if (claims.isIssuedAfter(now)) {
            return new IAccessCheck.Refused();
        }
        if (revocations.isRevoked(claims.jti(), claims.familyId())) {
            return new IAccessCheck.Refused();
        }
        if (claims.isExpiredAt(now)) {
            return new IAccessCheck.Expired();
        }
        return new IAccessCheck.Granted(claims);
    }

    @Override
    public TokenPair refresh(String refreshToken, Audience audience) {
        TokenClaims claims = readRefresh(refreshToken, audience).orElseThrow(AuthFailures::unauthenticated);
        Instant now = clock.instant();
        if (claims.isExpiredAt(now) || claims.isIssuedAfter(now)) {
            throw AuthFailures.unauthenticated();
        }
        if (revocations.isFamilyRevoked(claims.familyId())) {
            throw AuthFailures.unauthenticated();
        }
        Optional<RevocationEntry> earlier = revocations.markRotated(claims.jti(), now, claims.timeLeft(now));
        if (earlier.isPresent()) {
            if (earlier.get().isRecentRotation(now)) {
                throw AuthFailures.refreshSuperseded();
            }
            if (earlier.get().reason() == RevocationReason.ROTATED) {
                revocations.revokeFamily(claims.familyId());
            }
            throw AuthFailures.unauthenticated();
        }
        var user = users.findById(claims.userId()).orElseThrow(AuthFailures::unauthenticated);
        if (!allowedDomains.get().allows(user.email())) {
            revocations.revokeFamily(claims.familyId());
            throw AuthFailures.unauthenticated();
        }
        if (audience == Audience.MACHINE) {
            UUID machineRow = claims.machine().orElseThrow(AuthFailures::unauthenticated);
            if (!machines.touch(machineRow, claims.familyId(), now)) {
                throw AuthFailures.unauthenticated();
            }
        }
        return issue(claims.userId(), audience, claims.familyId(), claims.machineId());
    }

    @Override
    public void signOut(String accessToken, String refreshToken) {
        Instant now = clock.instant();
        Optional.ofNullable(accessToken).flatMap(codec::decode)
                .filter(c -> c.audience() == Audience.WEB)
                .ifPresent(c -> revocations.revokeToken(c.jti(), RevocationReason.LOGOUT, c.timeLeft(now)));
        Optional.ofNullable(refreshToken).flatMap(codec::decode)
                .filter(c -> c.audience() == Audience.WEB)
                .ifPresent(c -> revocations.revokeToken(c.jti(), RevocationReason.LOGOUT, c.timeLeft(now)));
    }

    @Override
    public Optional<TokenClaims> readRefresh(String refreshToken, Audience audience) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return Optional.empty();
        }
        return codec.decode(refreshToken).filter(c -> c.is(audience, TokenType.REFRESH));
    }

    @Override
    public void revokeFamily(UUID familyId) {
        revocations.revokeFamily(familyId);
    }

    @Override
    public void revokeToken(TokenClaims claims) {
        revocations.revokeToken(claims.jti(), RevocationReason.REVOKED, claims.timeLeft(clock.instant()));
    }
}
