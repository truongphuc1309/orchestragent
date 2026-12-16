package com.orchestragent.infrastructure.storage;

import com.orchestragent.domain.shared.exception.StorageUnavailableException;
import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import io.minio.GetObjectArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.errors.ErrorResponseException;
import io.minio.errors.MinioException;
import java.io.IOException;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Repository;

/**
 * Files in one bucket of an S3 store. The bucket is created when a write finds none, not at start: the server starts
 * and signs people in without a store, and goes on when the store was emptied under it.
 */
@Repository
class FileStorage implements IFileStorage {

    private static final Logger log = LoggerFactory.getLogger(FileStorage.class);

    private static final String NO_BUCKET = "NoSuchBucket";
    /** S3 answers that mean "nothing there". */
    private static final Set<String> MISSING = Set.of("NoSuchKey", "NoSuchObject", NO_BUCKET);
    /** Another request created the bucket at the same moment. */
    private static final Set<String> BUCKET_EXISTS = Set.of("BucketAlreadyOwnedByYou", "BucketAlreadyExists");

    private final MinioClient client;
    private final String bucket;

    FileStorage(MinioClient client, StorageProperties properties) {
        this.client = client;
        this.bucket = properties.bucket();
    }

    @Override
    public void put(String key, byte[] content, String mediaType) {
        try {
            write(PutObjectArgs.builder().bucket(bucket).object(key).data(content, content.length)
                    .contentType(mediaType).build());
        } catch (MinioException | RuntimeException e) {
            throw unavailable("store", e);
        }
    }

    @Override
    public Optional<byte[]> read(String key) {
        try (var response = client.getObject(GetObjectArgs.builder().bucket(bucket).object(key).build())) {
            return Optional.of(response.readAllBytes());
        } catch (ErrorResponseException e) {
            if (MISSING.contains(e.errorResponse().code())) {
                return Optional.empty();
            }
            throw unavailable("read", e);
        } catch (MinioException | IOException | RuntimeException e) {
            throw unavailable("read", e);
        }
    }

    @Override
    public void delete(String key) {
        try {
            client.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(key).build());
        } catch (ErrorResponseException e) {
            if (!MISSING.contains(e.errorResponse().code())) {
                throw unavailable("delete", e);
            }
        } catch (MinioException | RuntimeException e) {
            throw unavailable("delete", e);
        }
    }

    private void write(PutObjectArgs file) throws MinioException {
        try {
            client.putObject(file);
        } catch (ErrorResponseException e) {
            if (!NO_BUCKET.equals(e.errorResponse().code())) {
                throw e;
            }
            createBucket();
            client.putObject(file);
        }
    }

    private void createBucket() throws MinioException {
        try {
            client.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
            log.info("Created the storage bucket {}", bucket);
        } catch (ErrorResponseException e) {
            if (!BUCKET_EXISTS.contains(e.errorResponse().code())) {
                throw e;
            }
        }
    }

    /** The cause names the endpoint at most, never a credential. */
    private static StorageUnavailableException unavailable(String action, Exception cause) {
        log.warn("The file storage could not {} a file: {}", action, cause.toString());
        return new StorageUnavailableException(cause);
    }
}
