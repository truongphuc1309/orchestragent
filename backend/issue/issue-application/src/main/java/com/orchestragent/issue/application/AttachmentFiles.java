package com.orchestragent.issue.application;

import com.orchestragent.issue.application.port.AttachmentStorage;
import com.orchestragent.issue.domain.Attachment;
import com.orchestragent.issue.domain.AttachmentRepository;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import java.io.InputStream;
import org.springframework.stereotype.Component;

/**
 * The one place a new attachment is checked against the limit of the issue and written: first the bytes, then the
 * row. A row never points at a missing file; if the row cannot be written, the file is removed again.
 */
@Component
class AttachmentFiles {

    private final AttachmentRepository attachments;
    private final AttachmentStorage storage;

    AttachmentFiles(AttachmentRepository attachments, AttachmentStorage storage) {
        this.attachments = attachments;
        this.storage = storage;
    }

    void save(Attachment attachment, InputStream content) {
        if (attachments.countByIssue(attachment.workspaceId(), attachment.issueId()) >= Attachment.MAX_PER_ISSUE) {
            throw tooMany("An issue can hold at most " + Attachment.MAX_PER_ISSUE + " files");
        }
        storage.store(attachment.issueId(), attachment.id(), attachment.sizeBytes(), content);
        try {
            attachments.save(attachment);
        } catch (RuntimeException e) {
            storage.discard(attachment.issueId(), attachment.id());
            throw e;
        }
    }

    InputStream open(Attachment attachment) {
        return storage.open(attachment.issueId(), attachment.id()).orElseThrow(AttachmentFiles::notFound);
    }

    void discard(Attachment attachment) {
        storage.discard(attachment.issueId(), attachment.id());
    }

    static ValidationException tooMany(String message) {
        return new ValidationException("attachment.too_many", message);
    }

    static NotFoundException notFound() {
        return new NotFoundException("attachment.not_found", "Attachment not found");
    }
}
