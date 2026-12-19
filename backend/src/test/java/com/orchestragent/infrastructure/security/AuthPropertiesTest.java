package com.orchestragent.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class AuthPropertiesTest {

    private static AuthProperties with(String secret, String baseUrl, String clientId) {
        return new AuthProperties(secret, baseUrl, null, null, clientId, null, null, null, null, null, null);
    }

    @Test
    void theServerRefusesToStartWithoutASecretOfThirtyTwoBytes() {
        assertThatThrownBy(() -> with(null, "http://localhost:5173", "c")).hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> with("", "http://localhost:5173", "c")).hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> with("x".repeat(31), "http://localhost:5173", "c")).hasMessageContaining("JWT_SECRET");
    }

    @Test
    void theServerRefusesToStartWithoutABaseUrlOrAGoogleClient() {
        assertThatThrownBy(() -> with("x".repeat(32), "", "c")).hasMessageContaining("APP_BASE_URL");
        assertThatThrownBy(() -> with("x".repeat(32), "http://localhost:5173", " ")).hasMessageContaining("GOOGLE_CLIENT_ID");
    }

    @Test
    void defaultsFollowTheDesign() {
        AuthProperties p = with("x".repeat(32), "https://app.example.com/", "c");
        assertThat(p.baseUrl()).isEqualTo("https://app.example.com");
        assertThat(p.cookieSecure()).isTrue();
        assertThat(p.deviceStartsPerIpPerHour()).isEqualTo(20);
        assertThat(p.wrongCodesPerAccountPerHour()).isEqualTo(10);
        assertThat(p.refreshesPerIpPerHour()).isEqualTo(300);
        assertThat(p.devicePollInterval()).isEqualTo(Duration.ofSeconds(5));
        assertThat(p.toString()).doesNotContain("x".repeat(32));
        assertThat(with("x".repeat(32), "http://localhost:5173", "c").cookieSecure()).isFalse();
    }
}
