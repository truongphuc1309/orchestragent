package com.orchestragent.infrastructure.security;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.enums.TokenType;
import com.orchestragent.domain.identity.interfaces.gateway.ITokenCodec;
import com.orchestragent.domain.identity.valueobject.TokenClaims;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** HS256 JWTs signed with JWT_SECRET (design D2). The header carries a key ID so keys can rotate later. */
public class JwtTokenCodec implements ITokenCodec {

    static final String KEY_ID = "1";

    private final MACSigner signer;
    private final MACVerifier verifier;
    private final String issuer;

    public JwtTokenCodec(String secret, String issuer) {
        try {
            byte[] key = secret.getBytes(StandardCharsets.UTF_8);
            this.signer = new MACSigner(key);
            this.verifier = new MACVerifier(key);
        } catch (JOSEException e) {
            throw new IllegalStateException("JWT_SECRET is not a usable HS256 key", e);
        }
        this.issuer = issuer;
    }

    @Override
    public String encode(TokenClaims c) {
        JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder()
                .issuer(issuer)
                .subject(c.userId().toString())
                .audience(c.audience().wire())
                .claim("typ", c.type().wire())
                .jwtID(c.jti().toString())
                .claim("fid", c.familyId().toString())
                .issueTime(Date.from(c.issuedAt()))
                .expirationTime(Date.from(c.expiresAt()));
        c.machine().ifPresent(m -> claims.claim("mid", m.toString()));
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).keyID(KEY_ID).type(JOSEObjectType.JWT)
                .build(), claims.build());
        try {
            jwt.sign(signer);
        } catch (JOSEException e) {
            throw new IllegalStateException("Could not sign a token", e);
        }
        return jwt.serialize();
    }

    @Override
    public Optional<TokenClaims> decode(String token) {
        if (token == null || token.length() > 4096) {
            return Optional.empty();
        }
        try {
            SignedJWT jwt = SignedJWT.parse(token);
            if (!JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) || !KEY_ID.equals(jwt.getHeader().getKeyID())
                    || !jwt.verify(verifier)) {
                return Optional.empty();
            }
            JWTClaimsSet c = jwt.getJWTClaimsSet();
            List<String> audience = c.getAudience();
            if (!issuer.equals(c.getIssuer()) || audience == null || audience.size() != 1) {
                return Optional.empty();
            }
            Optional<Audience> aud = Audience.fromWire(audience.getFirst());
            Optional<TokenType> type = TokenType.fromWire(c.getStringClaim("typ"));
            if (aud.isEmpty() || type.isEmpty() || c.getIssueTime() == null || c.getExpirationTime() == null) {
                return Optional.empty();
            }
            String mid = c.getStringClaim("mid");
            return Optional.of(new TokenClaims(new UserId(UUID.fromString(c.getSubject())), aud.get(), type.get(),
                    UUID.fromString(c.getJWTID()), UUID.fromString(c.getStringClaim("fid")),
                    mid == null ? null : UUID.fromString(mid), c.getIssueTime().toInstant(),
                    c.getExpirationTime().toInstant()));
        } catch (ParseException | JOSEException | IllegalArgumentException | NullPointerException e) {
            return Optional.empty();
        }
    }
}
