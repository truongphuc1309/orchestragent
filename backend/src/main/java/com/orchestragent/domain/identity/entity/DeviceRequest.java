package com.orchestragent.domain.identity.entity;

import com.orchestragent.domain.identity.enums.DeviceState;
import com.orchestragent.domain.identity.enums.PollOutcome;
import com.orchestragent.domain.identity.valueobject.ConnectionCode;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * A pending orchestragent login (RFC 8628 device authorization). Lives 10 minutes. Only a pending request can be
 * approved or denied; the CLI may poll once per {@code interval}.
 */
public record DeviceRequest(
        UUID machineId,
        String hostname,
        String os,
        String cliVersion,
        String ipAddress,
        String userCode,
        DeviceState state,
        UserId approvedBy,
        Instant createdAt,
        Instant expiresAt,
        Instant lastPolledAt,
        Duration interval) {

    public static final Duration LIFETIME = Duration.ofMinutes(10);
    public static final Duration SLOW_DOWN_STEP = Duration.ofSeconds(5);

    public DeviceRequest {
        Objects.requireNonNull(machineId);
        Objects.requireNonNull(hostname);
        Objects.requireNonNull(os);
        Objects.requireNonNull(cliVersion);
        Objects.requireNonNull(ipAddress);
        Objects.requireNonNull(userCode);
        Objects.requireNonNull(state);
        Objects.requireNonNull(createdAt);
        Objects.requireNonNull(expiresAt);
        Objects.requireNonNull(interval);
        if (state == DeviceState.APPROVED && approvedBy == null) {
            throw new IllegalArgumentException("An approved request names who approved it");
        }
    }

    public static DeviceRequest start(UUID machineId, String hostname, String os, String cliVersion, String ipAddress,
                                      ConnectionCode code, Instant now, Duration interval) {
        return new DeviceRequest(machineId, hostname, os, cliVersion, ipAddress, code.display(), DeviceState.PENDING,
                null, now, now.plus(LIFETIME), null, interval);
    }

    public boolean isExpiredAt(Instant now) {
        return !now.isBefore(expiresAt);
    }

    public DeviceRequest approve(UserId by, Instant now) {
        requireDecidable(now);
        return new DeviceRequest(machineId, hostname, os, cliVersion, ipAddress, userCode, DeviceState.APPROVED,
                Objects.requireNonNull(by), createdAt, expiresAt, lastPolledAt, interval);
    }

    public DeviceRequest deny(Instant now) {
        requireDecidable(now);
        return new DeviceRequest(machineId, hostname, os, cliVersion, ipAddress, userCode, DeviceState.DENIED,
                null, createdAt, expiresAt, lastPolledAt, interval);
    }

    private void requireDecidable(Instant now) {
        if (isExpiredAt(now)) {
            throw notFound();
        }
        if (state != DeviceState.PENDING) {
            throw new DomainException(ErrorKind.CONFLICT, "device.not_pending",
                    "This connection request was already handled.");
        }
    }

    /**
     * What one poll of the CLI gets. The returned request carries the new poll time (and a longer interval after a
     * slow down); an approved or denied request is used up by the poll.
     */
    public PollResult poll(Instant now) {
        if (isExpiredAt(now)) {
            return new PollResult(PollOutcome.EXPIRED, this);
        }
        if (lastPolledAt != null && now.isBefore(lastPolledAt.plus(interval))) {
            DeviceRequest slower = new DeviceRequest(machineId, hostname, os, cliVersion, ipAddress, userCode, state,
                    approvedBy, createdAt, expiresAt, now, interval.plus(SLOW_DOWN_STEP));
            return new PollResult(PollOutcome.SLOW_DOWN, slower);
        }
        DeviceRequest polled = new DeviceRequest(machineId, hostname, os, cliVersion, ipAddress, userCode, state,
                approvedBy, createdAt, expiresAt, now, interval);
        return switch (state) {
            case PENDING -> new PollResult(PollOutcome.PENDING, polled);
            case APPROVED -> new PollResult(PollOutcome.APPROVED, polled);
            case DENIED -> new PollResult(PollOutcome.DENIED, polled);
        };
    }

    public record PollResult(PollOutcome outcome, DeviceRequest request) {

        /** Approved and denied requests are answered once, then forgotten. */
        public boolean usesUpTheRequest() {
            return outcome == PollOutcome.APPROVED || outcome == PollOutcome.DENIED;
        }
    }

    public static DomainException notFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "device.not_found",
                "No connection request has this code. It may have expired: run orchestragent login again.");
    }
}
