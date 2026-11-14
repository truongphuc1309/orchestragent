package com.orchestragent.issue.contract;

import java.util.UUID;

/** A file as other contexts see it. {@code commentId} is null for a file of the issue itself. */
public record AttachmentDetails(UUID id, UUID commentId, String fileName, long sizeBytes) {
}
