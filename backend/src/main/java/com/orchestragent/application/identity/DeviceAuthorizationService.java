package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import com.orchestragent.domain.identity.entity.DeviceRequest.PollResult;
import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.interfaces.repository.IDeviceRequestStore;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.IDeviceAuthorizationService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.policy.SignInLimits;
import com.orchestragent.domain.identity.valueobject.ConnectionCode;
import com.orchestragent.domain.identity.valueobject.DeviceAuthorization;
import com.orchestragent.domain.identity.valueobject.MachineLogin;
import com.orchestragent.domain.identity.valueobject.TokenClaims;
import com.orchestragent.domain.identity.valueobject.TokenPair;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.util.HashUtil;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.transaction.annotation.Transactional;

/** orchestragent login: the device authorization grant (RFC 8628) of design D7. */
public class DeviceAuthorizationService implements IDeviceAuthorizationService {

    private static final String RULE_START = "device-start";
    private static final String RULE_WRONG_CODE = "device-wrong-code";

    private final IDeviceRequestStore requests;
    private final IMachineRepository machines;
    private final IUserRepository users;
    private final ITokenService tokens;
    private final IRateLimiter rateLimiter;
    private final SignInLimits limits;
    private final Clock clock;
    private final SecureRandom random;
    private final Supplier<UUID> ids;

    public DeviceAuthorizationService(IDeviceRequestStore requests, IMachineRepository machines, IUserRepository users,
                                      ITokenService tokens, IRateLimiter rateLimiter, SignInLimits limits, Clock clock,
                                      SecureRandom random, Supplier<UUID> ids) {
        this.requests = requests;
        this.machines = machines;
        this.users = users;
        this.tokens = tokens;
        this.rateLimiter = rateLimiter;
        this.limits = limits;
        this.clock = clock;
        this.random = random;
        this.ids = ids;
    }

    @Override
    public DeviceAuthorization start(UUID machineId, String hostname, String os, String cliVersion, String ipAddress) {
        rateLimiter.hit(RULE_START, ipAddress, limits.startsPerIpPerHour(), SignInLimits.WINDOW);
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        String deviceCode = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        ConnectionCode code = ConnectionCode.random(random);
        DeviceRequest request = DeviceRequest.start(machineId, clean(hostname), clean(os), clean(cliVersion),
                ipAddress, code, clock.instant(), limits.pollInterval());
        requests.create(HashUtil.sha256(deviceCode), HashUtil.sha256(code.normalized()), request, DeviceRequest.LIFETIME);
        return new DeviceAuthorization(deviceCode, code.display(), DeviceRequest.LIFETIME, limits.pollInterval());
    }

    @Override
    public DeviceRequest details(String userCode, UserId viewer) {
        String hash = hashOf(userCode, viewer);
        Optional<DeviceRequest> found = requests.findByUserCode(hash).filter(r -> !r.isExpiredAt(clock.instant()));
        if (found.isEmpty()) {
            wrongCode(viewer);
            throw DeviceRequest.notFound();
        }
        return found.get();
    }

    @Override
    public DeviceRequest approve(String userCode, UserId approver) {
        String hash = hashOf(userCode, approver);
        if (requests.findByUserCode(hash).isEmpty()) {
            wrongCode(approver);
            throw DeviceRequest.notFound();
        }
        return requests.approve(hash, approver, clock.instant());
    }

    @Override
    public DeviceRequest deny(String userCode, UserId denier) {
        String hash = hashOf(userCode, denier);
        if (requests.findByUserCode(hash).isEmpty()) {
            wrongCode(denier);
            throw DeviceRequest.notFound();
        }
        return requests.deny(hash, clock.instant());
    }

    private String hashOf(String userCode, UserId person) {
        if (rateLimiter.isExhausted(RULE_WRONG_CODE, person.toString(), limits.wrongCodesPerAccountPerHour())) {
            throw new DomainException(ErrorKind.RATE_LIMITED, "rate_limited", "Too many wrong codes; try again later.",
                    SignInLimits.WINDOW);
        }
        Optional<ConnectionCode> code = ConnectionCode.parse(userCode);
        if (code.isEmpty()) {
            wrongCode(person);
            throw DeviceRequest.notFound();
        }
        return HashUtil.sha256(code.get().normalized());
    }

    private void wrongCode(UserId person) {
        rateLimiter.hit(RULE_WRONG_CODE, person.toString(), Integer.MAX_VALUE, SignInLimits.WINDOW);
    }

    @Override
    @Transactional
    public MachineLogin exchange(String deviceCode, String previousRefreshToken) {
        if (deviceCode == null || deviceCode.isBlank() || deviceCode.length() > 200) {
            throw expired();
        }
        Instant now = clock.instant();
        PollResult result = requests.poll(HashUtil.sha256(deviceCode), now).orElseThrow(DeviceAuthorizationService::expired);
        DeviceRequest request = result.request();
        switch (result.outcome()) {
            case PENDING -> throw new DomainException(ErrorKind.INVALID, "device.authorization_pending",
                    "The connection request is waiting for approval.");
            case SLOW_DOWN -> throw new DomainException(ErrorKind.INVALID, "device.slow_down",
                    "Polling too fast; wait longer between requests.", request.interval());
            case DENIED -> throw new DomainException(ErrorKind.INVALID, "device.access_denied",
                    "The connection request was denied.");
            case EXPIRED -> throw expired();
            case APPROVED -> {
                // continue below
            }
        }
        UserId userId = request.approvedBy();
        var user = users.findById(userId).orElseThrow(DeviceAuthorizationService::expired);
        UUID familyId = ids.get();
        IMachineRepository.Connected connected = machines.connect(userId, request.machineId(), request.hostname(),
                request.os(), request.cliVersion(), familyId, now);
        connected.replacedFamily().ifPresent(tokens::revokeFamily);
        Optional<TokenClaims> previous = tokens.readRefresh(previousRefreshToken, Audience.MACHINE)
                .filter(c -> c.userId().equals(userId));
        previous.ifPresent(c -> {
            tokens.revokeToken(c);
            if (!c.familyId().equals(familyId)) {
                tokens.revokeFamily(c.familyId());
                machines.findByFamily(c.familyId()).ifPresent(old -> machines.delete(old.id()));
            }
        });
        TokenPair pair = tokens.issueForMachine(userId, familyId, connected.machine().id());
        return new MachineLogin(pair, user.email());
    }

    private static DomainException expired() {
        return new DomainException(ErrorKind.INVALID, "device.expired",
                "The connection request expired or was already used. Run orchestragent login again.");
    }

    private static String clean(String value) {
        String v = value == null ? "" : value.strip();
        StringBuilder sb = new StringBuilder();
        v.codePoints().filter(cp -> !Character.isISOControl(cp) && Character.getType(cp) != Character.FORMAT)
                .forEach(sb::appendCodePoint);
        String out = sb.toString();
        return out.length() > 255 ? out.substring(0, 255) : out;
    }
}
