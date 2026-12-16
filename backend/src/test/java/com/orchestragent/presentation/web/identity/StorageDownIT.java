package com.orchestragent.presentation.web.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Pictures;
import com.orchestragent.support.TestcontainersConfiguration;
import io.minio.MinioClient;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** No file storage behind the server: it starts, people sign in and edit their profile; only pictures fail. */
@ExtendWith(OutputCaptureExtension.class)
class StorageDownIT extends IntegrationTest {

    @TestConfiguration(proxyBeanMethods = false)
    static class NoStore {
        @Bean
        @Primary
        MinioClient unreachableStore() {
            // Port 1: nothing listens there, the connection is refused at once.
            return MinioClient.builder().endpoint("http://localhost:1")
                    .credentials(TestcontainersConfiguration.STORAGE_ACCESS_KEY,
                            TestcontainersConfiguration.STORAGE_SECRET_KEY).build();
        }
    }

    @Test
    void onlyPicturesFailAndTheLogHoldsNoCredential(CapturedOutput output) {
        BrowserClient b = signedIn("ada");
        HttpResponse<String> upload = b.putFile("/api/me/avatar", "a.png", "image/png", Pictures.png("1"));
        assertThat(upload.statusCode()).isEqualTo(503);
        assertThat(upload.body()).contains("storage.unavailable");
        assertThat(upload.headers().firstValue("Retry-After")).isPresent();

        HttpResponse<String> saved = b.patch("/api/me", "{\"displayName\": \"Still works\"}");
        assertThat(saved.statusCode()).isEqualTo(200);
        assertThat(b.get("/api/me").body()).contains("Still works").contains("\"avatarUrl\":null");

        assertThat(output.getAll()).contains("The file storage could not store a file")
                .doesNotContain(TestcontainersConfiguration.STORAGE_ACCESS_KEY)
                .doesNotContain(TestcontainersConfiguration.STORAGE_SECRET_KEY);
    }
}
