package com.orchestragent.infrastructure.storage;

import io.minio.MinioClient;
import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The S3 client (the MinIO SDK is a plain S3 client; RustFS in development). Creating it opens no connection. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(StorageProperties.class)
public class StorageConfig {

    private static final Duration CONNECT = Duration.ofSeconds(3);
    private static final Duration TRANSFER = Duration.ofSeconds(20);

    @Bean
    MinioClient minioClient(StorageProperties properties) {
        MinioClient.Builder builder = MinioClient.builder().endpoint(properties.endpoint());
        if (!properties.accessKey().isBlank()) {
            builder.credentials(properties.accessKey(), properties.secretKey());
        }
        MinioClient client = builder.build();
        // The SDK waits five minutes by default: far too long for a person waiting on a page.
        client.setTimeout(CONNECT.toMillis(), TRANSFER.toMillis(), TRANSFER.toMillis());
        return client;
    }
}
