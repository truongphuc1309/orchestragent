package com.orchestragent.daemon.protocol;

import java.util.List;
import java.util.UUID;

/**
 * The issue a claimed task is about. {@code key} is its human-friendly name ({@code WEB-12}: project key and
 * {@code number}, which counts per project); a server older than projects sends no key, so it may be null.
 * {@code attachments} are the files uploaded to the issue itself (empty from a server that has no attachments).
 */
public record IssueInfo(
        UUID id, String key, int number, String title, String description, List<AttachmentInfo> attachments) {

    public IssueInfo {
        attachments = attachments == null ? List.of() : List.copyOf(attachments);
    }

    /** An issue without attachments. */
    public IssueInfo(UUID id, String key, int number, String title, String description) {
        this(id, key, number, title, description, List.of());
    }

    /** {@code WEB-12}, or {@code #12} from a server that sends no key. */
    public String label() {
        return key == null || key.isBlank() ? "#" + number : key;
    }
}
