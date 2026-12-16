package com.orchestragent.support;

import com.orchestragent.domain.shared.exception.StorageUnavailableException;
import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/** In-memory fake of the file storage, for application tests. */
public final class InMemoryFileStorage implements IFileStorage {

    public final Map<String, byte[]> files = new LinkedHashMap<>();
    public boolean down;
    public boolean deletesFail;

    private void check(boolean failing) {
        if (down || failing) {
            throw new StorageUnavailableException(new IllegalStateException("down"));
        }
    }

    @Override
    public void put(String key, byte[] content, String mediaType) {
        check(false);
        files.put(key, content);
    }

    @Override
    public Optional<byte[]> read(String key) {
        check(false);
        return Optional.ofNullable(files.get(key));
    }

    @Override
    public void delete(String key) {
        check(deletesFail);
        files.remove(key);
    }
}
