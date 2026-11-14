package com.orchestragent.daemon.protocol;

import java.util.UUID;

/**
 * A file on an issue or a comment, as the claim lists it. The daemon downloads it with
 * {@code GET /api/daemon/tasks/{taskId}/attachments/{id}}. {@code fileName} is what people called the file; it comes from
 * the server, so the daemon never uses it as a path. The same record answers
 * {@code POST /api/daemon/tasks/{taskId}/attachments}, which stores a file the agent made.
 */
public record AttachmentInfo(UUID id, String fileName, long sizeBytes) {
}
