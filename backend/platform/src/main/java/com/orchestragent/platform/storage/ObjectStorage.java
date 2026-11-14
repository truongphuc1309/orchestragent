package com.orchestragent.platform.storage;

import java.io.InputStream;
import java.util.Optional;

/**
 * A key-value store for files. Keys start with the name of the context that owns them ({@code identity/...}), so
 * a context that moves to its own service can take its objects with it. Every method throws
 * {@link StorageUnavailableException} when the store cannot be reached.
 */
public interface ObjectStorage {

    /** Stores the object, replacing any object with the same key. */
    void put(String key, byte[] content, String contentType);

    /**
     * Stores the object from a stream of exactly {@code size} bytes without holding it in memory, replacing any object
     * with the same key.
     */
    void put(String key, InputStream content, long size, String contentType);

    /** Empty when there is no object with this key. */
    Optional<StoredObject> get(String key);

    /** The content of the object as a stream the caller must close, or empty when there is no such object. */
    Optional<InputStream> open(String key);

    /** Deleting a key that does not exist is not an error. */
    void delete(String key);

    /** Deletes every object whose key starts with {@code prefix}, which must end with {@code /}. Nothing there is fine. */
    void deleteByPrefix(String prefix);

    record StoredObject(byte[] content, String contentType) {
    }
}
