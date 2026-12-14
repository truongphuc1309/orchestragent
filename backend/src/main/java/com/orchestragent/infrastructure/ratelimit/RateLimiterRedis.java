package com.orchestragent.infrastructure.ratelimit;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.util.HashUtil;
import com.orchestragent.infrastructure.persistence.RedisFailures;
import java.time.Duration;
import java.util.List;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/** Fixed windows in keys {@code ratelimit:<rule>:<hash of key>} (design D9). */
@Component
class RateLimiterRedis implements IRateLimiter {

    private static final RedisScript<Long> HIT = RedisScript.of("""
            local n = redis.call('INCR', KEYS[1])
            if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
            return n""", Long.class);

    private final StringRedisTemplate redis;

    RateLimiterRedis(StringRedisTemplate redis) {
        this.redis = redis;
    }

    private static String key(String rule, String key) {
        return "ratelimit:" + rule + ":" + HashUtil.sha256(key);
    }

    @Override
    public void hit(String rule, String key, int limit, Duration window) {
        Long count = RedisFailures.guard(() ->
                redis.execute(HIT, List.of(key(rule, key)), String.valueOf(window.toMillis())));
        if (count != null && count > limit) {
            Long ttl = RedisFailures.guard(() -> redis.getExpire(key(rule, key)));
            throw limited(ttl == null || ttl < 1 ? window : Duration.ofSeconds(ttl));
        }
    }

    @Override
    public boolean isExhausted(String rule, String key, int limit) {
        String value = RedisFailures.guard(() -> redis.opsForValue().get(key(rule, key)));
        return value != null && Long.parseLong(value) >= limit;
    }

    static DomainException limited(Duration retryAfter) {
        return new DomainException(ErrorKind.RATE_LIMITED, "rate_limited", "Too many requests; try again later.",
                retryAfter);
    }
}
