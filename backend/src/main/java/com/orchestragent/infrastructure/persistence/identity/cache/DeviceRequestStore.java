package com.orchestragent.infrastructure.persistence.identity.cache;

import com.orchestragent.domain.identity.entity.DeviceRequest;
import com.orchestragent.domain.identity.entity.DeviceRequest.PollResult;
import com.orchestragent.domain.identity.enums.DeviceState;
import com.orchestragent.domain.identity.enums.PollOutcome;
import com.orchestragent.domain.identity.interfaces.repository.IDeviceRequestStore;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.infrastructure.persistence.RedisFailures;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/**
 * Keys {@code device:<sha256(deviceCode)>} (a hash) and {@code usercode:<sha256(userCode)>} (the device hash), both
 * with the request's time to live. Decisions and polls are Lua scripts, so they are atomic (design D7).
 */
@Component
class DeviceRequestStore implements IDeviceRequestStore {

    private static final RedisScript<String> DECIDE = RedisScript.of("""
            local dh = redis.call('GET', KEYS[1])
            if not dh then return 'not_found' end
            local dk = 'device:' .. dh
            local f = redis.call('HMGET', dk, 'expiresAt', 'state')
            if not f[1] then return 'not_found' end
            if tonumber(ARGV[1]) >= tonumber(f[1]) then return 'not_found' end
            if f[2] ~= 'pending' then return 'not_pending' end
            redis.call('HSET', dk, 'state', ARGV[2], 'approvedBy', ARGV[3])
            return 'ok'""", String.class);

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static final RedisScript<List> POLL = RedisScript.of("""
            if redis.call('EXISTS', KEYS[1]) == 0 then return {'missing'} end
            local f = redis.call('HMGET', KEYS[1], 'expiresAt', 'lastPolledAt', 'interval', 'state', 'userKey')
            local now = tonumber(ARGV[1])
            local outcome
            if now >= tonumber(f[1]) then
              outcome = 'expired'
            elseif f[2] and f[2] ~= '' and now < tonumber(f[2]) + tonumber(f[3]) then
              redis.call('HSET', KEYS[1], 'lastPolledAt', ARGV[1], 'interval', tonumber(f[3]) + tonumber(ARGV[2]))
              outcome = 'slow_down'
            else
              redis.call('HSET', KEYS[1], 'lastPolledAt', ARGV[1])
              outcome = f[4]
            end
            local out = {outcome}
            for _, v in ipairs(redis.call('HGETALL', KEYS[1])) do table.insert(out, v) end
            if outcome == 'approved' or outcome == 'denied' or outcome == 'expired' then
              redis.call('DEL', KEYS[1], f[5])
            end
            return out""", List.class);

    private final StringRedisTemplate redis;

    DeviceRequestStore(StringRedisTemplate redis) {
        this.redis = redis;
    }

    private static String deviceKey(String hash) {
        return "device:" + hash;
    }

    private static String userKey(String hash) {
        return "usercode:" + hash;
    }

    @Override
    public void create(String deviceCodeHash, String userCodeHash, DeviceRequest request, Duration ttl) {
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("machineId", request.machineId().toString());
        fields.put("hostname", request.hostname());
        fields.put("os", request.os());
        fields.put("cliVersion", request.cliVersion());
        fields.put("ip", request.ipAddress());
        fields.put("userCode", request.userCode());
        fields.put("state", request.state().wire());
        fields.put("approvedBy", "");
        fields.put("createdAt", String.valueOf(request.createdAt().toEpochMilli()));
        fields.put("expiresAt", String.valueOf(request.expiresAt().toEpochMilli()));
        fields.put("lastPolledAt", "");
        fields.put("interval", String.valueOf(request.interval().toMillis()));
        fields.put("userKey", userKey(userCodeHash));
        RedisFailures.run(() -> redis.executePipelined((org.springframework.data.redis.core.SessionCallback<Object>)
                new org.springframework.data.redis.core.SessionCallback<>() {
                    @Override
                    @SuppressWarnings("unchecked")
                    public <K, V> Object execute(org.springframework.data.redis.core.RedisOperations<K, V> ops) {
                        var string = (org.springframework.data.redis.core.RedisOperations<String, String>) ops;
                        string.opsForHash().putAll(deviceKey(deviceCodeHash), fields);
                        string.expire(deviceKey(deviceCodeHash), ttl);
                        string.opsForValue().set(userKey(userCodeHash), deviceCodeHash, ttl);
                        return null;
                    }
                }));
    }

    @Override
    public Optional<DeviceRequest> findByUserCode(String userCodeHash) {
        String deviceHash = RedisFailures.guard(() -> redis.opsForValue().get(userKey(userCodeHash)));
        if (deviceHash == null) {
            return Optional.empty();
        }
        Map<Object, Object> raw = RedisFailures.guard(() -> redis.opsForHash().entries(deviceKey(deviceHash)));
        if (raw == null || raw.isEmpty()) {
            return Optional.empty();
        }
        Map<String, String> fields = new HashMap<>();
        raw.forEach((k, v) -> fields.put(String.valueOf(k), String.valueOf(v)));
        return Optional.of(read(fields));
    }

    @Override
    public DeviceRequest approve(String userCodeHash, UserId by, Instant now) {
        return decide(userCodeHash, DeviceState.APPROVED, by.toString(), now);
    }

    @Override
    public DeviceRequest deny(String userCodeHash, Instant now) {
        return decide(userCodeHash, DeviceState.DENIED, "", now);
    }

    private DeviceRequest decide(String userCodeHash, DeviceState state, String by, Instant now) {
        String result = RedisFailures.guard(() -> redis.execute(DECIDE, List.of(userKey(userCodeHash)),
                String.valueOf(now.toEpochMilli()), state.wire(), by));
        if ("not_pending".equals(result)) {
            throw new DomainException(ErrorKind.CONFLICT, "device.not_pending",
                    "This connection request was already handled.");
        }
        if (!"ok".equals(result)) {
            throw DeviceRequest.notFound();
        }
        return findByUserCode(userCodeHash).orElseThrow(DeviceRequest::notFound);
    }

    @Override
    @SuppressWarnings("unchecked")
    public Optional<PollResult> poll(String deviceCodeHash, Instant now) {
        List<Object> reply = RedisFailures.guard(() -> redis.execute(POLL, List.of(deviceKey(deviceCodeHash)),
                String.valueOf(now.toEpochMilli()), String.valueOf(DeviceRequest.SLOW_DOWN_STEP.toMillis())));
        if (reply == null || reply.isEmpty() || "missing".equals(String.valueOf(reply.getFirst()))) {
            return Optional.empty();
        }
        Map<String, String> fields = new HashMap<>();
        for (int i = 1; i + 1 < reply.size(); i += 2) {
            fields.put(String.valueOf(reply.get(i)), String.valueOf(reply.get(i + 1)));
        }
        PollOutcome outcome = PollOutcome.valueOf(String.valueOf(reply.getFirst()).toUpperCase(Locale.ROOT));
        return Optional.of(new PollResult(outcome, read(fields)));
    }

    private static DeviceRequest read(Map<String, String> f) {
        DeviceState state = DeviceState.valueOf(f.get("state").toUpperCase(Locale.ROOT));
        String approvedBy = f.getOrDefault("approvedBy", "");
        String lastPolled = f.getOrDefault("lastPolledAt", "");
        return new DeviceRequest(UUID.fromString(f.get("machineId")), f.get("hostname"), f.get("os"),
                f.get("cliVersion"), f.get("ip"), f.get("userCode"), state,
                approvedBy.isEmpty() ? null : new UserId(UUID.fromString(approvedBy)),
                Instant.ofEpochMilli(Long.parseLong(f.get("createdAt"))),
                Instant.ofEpochMilli(Long.parseLong(f.get("expiresAt"))),
                lastPolled.isEmpty() ? null : Instant.ofEpochMilli(Long.parseLong(lastPolled)),
                Duration.ofMillis(Long.parseLong(f.get("interval"))));
    }
}
