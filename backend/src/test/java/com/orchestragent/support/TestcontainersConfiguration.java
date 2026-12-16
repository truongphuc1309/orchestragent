package com.orchestragent.support;

import java.time.Clock;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Containers shared by every integration test ({@code *IT}) and every Spring context of the run: Postgres, Redis
 * without persistence, the fake Google (navikt/mock-oauth2-server with its login form) and the S3 store (RustFS).
 * Also a clock tests can move.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    public static final String POSTGRES_IMAGE = "postgres:17-alpine";
    public static final String REDIS_IMAGE = "redis:8-alpine";
    public static final String MOCK_OIDC_IMAGE = "ghcr.io/navikt/mock-oauth2-server:8.0.1";

    public static final String RUSTFS_IMAGE = "rustfs/rustfs:1.0.5";
    public static final String STORAGE_ACCESS_KEY = "test-access-key";
    public static final String STORAGE_SECRET_KEY = "test-secret-key-not-a-real-one";

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer(DockerImageName.parse(POSTGRES_IMAGE));

    public static final GenericContainer<?> REDIS = new GenericContainer<>(DockerImageName.parse(REDIS_IMAGE))
            .withCommand("redis-server", "--save", "", "--appendonly", "no")
            .withExposedPorts(6379);

    public static final GenericContainer<?> MOCK_OIDC = new GenericContainer<>(DockerImageName.parse(MOCK_OIDC_IMAGE))
            .withEnv("JSON_CONFIG", "{\"interactiveLogin\": true}")
            .withExposedPorts(8080)
            .waitingFor(Wait.forHttp("/google/.well-known/openid-configuration").forStatusCode(200));

    public static final GenericContainer<?> RUSTFS = new GenericContainer<>(DockerImageName.parse(RUSTFS_IMAGE))
            .withEnv("RUSTFS_ACCESS_KEY", STORAGE_ACCESS_KEY)
            .withEnv("RUSTFS_SECRET_KEY", STORAGE_SECRET_KEY)
            .withExposedPorts(9000)
            .waitingFor(Wait.forHttp("/health").forPort(9000).forStatusCode(200));

    static {
        POSTGRES.start();
        RUSTFS.start();
        REDIS.start();
        MOCK_OIDC.start();
    }

    public static String issuer() {
        return "http://" + MOCK_OIDC.getHost() + ":" + MOCK_OIDC.getMappedPort(8080) + "/google";
    }

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return POSTGRES;
    }

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redis() {
        return REDIS;
    }

    @Bean
    DynamicPropertyRegistrar mockOidcIssuer() {
        return registry -> registry.add("orchestragent.auth.oidc-issuer-uri", TestcontainersConfiguration::issuer);
    }

    @Bean
    DynamicPropertyRegistrar storageAddress() {
        return registry -> {
            registry.add("orchestragent.storage.endpoint",
                    () -> "http://" + RUSTFS.getHost() + ":" + RUSTFS.getMappedPort(9000));
            registry.add("orchestragent.storage.access-key", () -> STORAGE_ACCESS_KEY);
            registry.add("orchestragent.storage.secret-key", () -> STORAGE_SECRET_KEY);
        };
    }

    @Bean
    MutableClock mutableClock() {
        return new MutableClock();
    }

    @Bean
    @Primary
    Clock testClock(MutableClock clock) {
        return clock;
    }
}
