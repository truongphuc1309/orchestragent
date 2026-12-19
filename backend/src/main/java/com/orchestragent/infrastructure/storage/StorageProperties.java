package com.orchestragent.infrastructure.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** The S3 store, from the environment (see .env.example). The server starts without one; only files need it. */
@ConfigurationProperties("orchestragent.storage")
public record StorageProperties(String endpoint, String bucket, String accessKey, String secretKey) {

    public StorageProperties {
        accessKey = accessKey == null ? "" : accessKey;
        secretKey = secretKey == null ? "" : secretKey;
    }

    @Override
    public String toString() {
        return "StorageProperties[endpoint=" + endpoint + ", bucket=" + bucket + "]";
    }
}
