package com.orchestragent.daemon.protocol;

import java.time.Instant;
import java.util.List;

/**
 * A comment on the issue, oldest first. {@code authorType} is member, agent or system. {@code attachments} are the
 * files the comment carries (empty from a server that has no attachments).
 */
public record CommentInfo(
        String authorType, String authorName, String body, Instant createdAt, List<AttachmentInfo> attachments) {

    public CommentInfo {
        attachments = attachments == null ? List.of() : List.copyOf(attachments);
    }

    /** A comment without attachments. */
    public CommentInfo(String authorType, String authorName, String body, Instant createdAt) {
        this(authorType, authorName, body, createdAt, List.of());
    }
}
