package com.orchestragent.domain.identity.interfaces.repository;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

/**
 * Pending CLI logins. Keys are hashes of the device code and of the connection code; the codes themselves are never
 * stored. Every operation that changes a request is atomic.
 */
public interface IDeviceRequestStore {

    void create(String deviceCodeHash, String userCodeHash, DeviceRequest request, Duration ttl);

    Optional<DeviceRequest> findByUserCode(String userCodeHash);

    /** Approves a pending request; throws device.not_found or device.not_pending like {@link DeviceRequest#approve}. */
    DeviceRequest approve(String userCodeHash, UserId by, Instant now);

    DeviceRequest deny(String userCodeHash, Instant now);

    /**
     * One poll of the CLI, atomically: records the poll time, and when the answer is final (approved, denied)
     * removes the request so the tokens can be fetched only once. Empty when no request has this device code.
     */
    Optional<DeviceRequest.PollResult> poll(String deviceCodeHash, Instant now);
}
