package com.orchestragent.issue.infrastructure.adapter.out.storage;

import com.orchestragent.issue.application.port.AttachmentStorage;
import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.platform.storage.ObjectStorage;
import java.io.InputStream;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Attachments as objects {@code issue/attachments/{issueId}/{attachmentId}} in the shared object storage. The key is made
 * of IDs only, never of a file name, and every object is stored as opaque bytes.
 */
@Component
class ObjectStorageAttachmentStorage implements AttachmentStorage {

    private static final Logger log = LoggerFactory.getLogger(ObjectStorageAttachmentStorage.class);
    private static final String OPAQUE = "application/octet-stream";

    private final ObjectStorage storage;

    ObjectStorageAttachmentStorage(ObjectStorage storage) {
        this.storage = storage;
    }

    static String prefix(IssueId issueId) {
        return "issue/attachments/" + issueId.value() + "/";
    }

    static String key(IssueId issueId, AttachmentId id) {
        return prefix(issueId) + id.value();
    }

    @Override
    public void store(IssueId issueId, AttachmentId id, long size, InputStream content) {
        storage.put(key(issueId, id), content, size, OPAQUE);
    }

    @Override
    public Optional<InputStream> open(IssueId issueId, AttachmentId id) {
        return storage.open(key(issueId, id));
    }

    @Override
    public void discard(IssueId issueId, AttachmentId id) {
        try {
            storage.delete(key(issueId, id));
        } catch (RuntimeException e) {
            log.warn("Could not delete the unused attachment {}: {}", key(issueId, id), e.toString());
        }
    }

    @Override
    public void discardAll(IssueId issueId) {
        storage.deleteByPrefix(prefix(issueId));
    }
}
