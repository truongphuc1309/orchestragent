package com.orchestragent.issue.application.port;

import com.orchestragent.issue.domain.AttachmentId;
import com.orchestragent.issue.domain.IssueId;
import java.io.InputStream;
import java.util.Optional;

/** Where the bytes of attachments live. Every method fails with an unchecked exception when the store is down. */
public interface AttachmentStorage {

    /** Stores exactly {@code size} bytes read from {@code content}. */
    void store(IssueId issueId, AttachmentId id, long size, InputStream content);

    /** The bytes as a stream the caller must close, or empty when the object is gone. */
    Optional<InputStream> open(IssueId issueId, AttachmentId id);

    /** Removes one file; a failure is logged, not thrown, because the row that pointed at it is already gone. */
    void discard(IssueId issueId, AttachmentId id);

    /** Removes every file of the issue. Throws when the store fails, so the caller can try again. */
    void discardAll(IssueId issueId);
}
