package com.orchestragent.platform;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.testsupport.IntegrationTest;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import com.orchestragent.platform.storage.ObjectStorage;

/** The streaming and prefix calls of the object storage against a real S3-compatible store. */
class ObjectStorageStreamingIntegrationTest extends IntegrationTest {

    @Autowired
    ObjectStorage storage;

    private static InputStream stream(String text) {
        return new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8));
    }

    private String read(String key) throws IOException {
        Optional<InputStream> opened = storage.open(key);
        assertThat(opened).isPresent();
        try (InputStream in = opened.get()) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    @Test
    void aStreamIsStoredAndOpenedAgain() throws IOException {
        String key = "test/streams/" + UUID.randomUUID();

        storage.put(key, stream("hello streams"), 13, "application/octet-stream");

        assertThat(read(key)).isEqualTo("hello streams");
        assertThat(storage.get(key)).isPresent().get().satisfies(object -> assertThat(object.content()).hasSize(13));
    }

    @Test
    void openingAMissingObjectGivesEmpty() {
        assertThat(storage.open("test/streams/" + UUID.randomUUID())).isEmpty();
    }

    @Test
    void aStreamThatIsShorterThanItsSizeIsRefused() {
        String key = "test/streams/" + UUID.randomUUID();

        assertThatThrownBy(() -> storage.put(key, stream("short"), 50, "application/octet-stream"))
                .isInstanceOf(RuntimeException.class);

        assertThat(storage.open(key)).isEmpty();
    }

    @Test
    void deletingByPrefixRemovesOnlyThatFolder() throws IOException {
        String base = "test/prefix/" + UUID.randomUUID();
        storage.put(base + "/a", stream("a"), 1, "application/octet-stream");
        storage.put(base + "/b", stream("b"), 1, "application/octet-stream");
        storage.put(base + "x/c", stream("c"), 1, "application/octet-stream");
        storage.put(base + "-other/d", stream("d"), 1, "application/octet-stream");

        storage.deleteByPrefix(base + "/");

        assertThat(storage.open(base + "/a")).isEmpty();
        assertThat(storage.open(base + "/b")).isEmpty();
        assertThat(read(base + "x/c")).as("a longer name that starts the same is not in the folder").isEqualTo("c");
        assertThat(read(base + "-other/d")).isEqualTo("d");
    }

    @Test
    void deletingAFolderThatIsNotThereIsFineAndAPrefixMustEndWithASlash() {
        storage.deleteByPrefix("test/prefix/" + UUID.randomUUID() + "/");

        assertThatThrownBy(() -> storage.deleteByPrefix("test/prefix"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
