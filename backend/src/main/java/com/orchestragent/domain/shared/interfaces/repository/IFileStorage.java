package com.orchestragent.domain.shared.interfaces.repository;

import java.util.Optional;

/**
 * Files of every area, by key ({@code identity/avatars/<user>/<avatar>}). Each method throws
 * {@link com.orchestragent.domain.shared.exception.StorageUnavailableException} when the store does not answer.
 */
public interface IFileStorage {

    void put(String key, byte[] content, String mediaType);

    /** The whole file, or empty when there is none with this key. */
    Optional<byte[]> read(String key);

    /** Deletes the file; nothing happens when there is none. */
    void delete(String key);
}
