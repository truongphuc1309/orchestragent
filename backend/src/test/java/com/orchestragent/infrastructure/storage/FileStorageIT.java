package com.orchestragent.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import com.orchestragent.support.IntegrationTest;
import io.minio.BucketExistsArgs;
import io.minio.MinioClient;
import io.minio.RemoveBucketArgs;
import io.minio.StatObjectArgs;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class FileStorageIT extends IntegrationTest {

    @Autowired
    IFileStorage files;

    @Autowired
    MinioClient client;

    @Autowired
    StorageProperties properties;

    @Test
    void aFileIsStoredReadReplacedAndDeleted() throws Exception {
        String key = "test/" + UUID.randomUUID();
        files.put(key, new byte[] {1, 2, 3}, "image/png");
        assertThat(files.read(key)).hasValueSatisfying(b -> assertThat(b).containsExactly(1, 2, 3));
        assertThat(client.statObject(StatObjectArgs.builder().bucket(properties.bucket()).object(key).build())
                .contentType()).isEqualTo("image/png");

        files.put(key, new byte[] {4}, "image/png");
        assertThat(files.read(key)).hasValueSatisfying(b -> assertThat(b).containsExactly(4));

        files.delete(key);
        assertThat(files.read(key)).isEmpty();
        files.delete(key);
    }

    @Test
    void theBucketIsCreatedByTheFirstWriteAndNotBefore() throws Exception {
        String bucket = "first-write-" + UUID.randomUUID();
        FileStorage fresh = new FileStorage(client,
                new StorageProperties(properties.endpoint(), bucket, properties.accessKey(), properties.secretKey()));
        BucketExistsArgs exists = BucketExistsArgs.builder().bucket(bucket).build();

        assertThat(fresh.read("nothing")).isEmpty();
        fresh.delete("nothing");
        assertThat(client.bucketExists(exists)).isFalse();

        fresh.put("a/b", new byte[] {1}, "image/png");
        assertThat(client.bucketExists(exists)).isTrue();
        assertThat(fresh.read("a/b")).isPresent();
    }

    @Test
    void aStoreEmptiedWhileTheServerRunsGetsItsBucketBack() throws Exception {
        String bucket = "emptied-" + UUID.randomUUID();
        FileStorage storage = new FileStorage(client,
                new StorageProperties(properties.endpoint(), bucket, properties.accessKey(), properties.secretKey()));
        storage.put("a", new byte[] {1}, "image/png");
        storage.delete("a");
        client.removeBucket(RemoveBucketArgs.builder().bucket(bucket).build());

        storage.put("b", new byte[] {2}, "image/png");
        assertThat(storage.read("b")).isPresent();
    }
}
