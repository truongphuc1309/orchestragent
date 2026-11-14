package com.orchestragent.issue.contract;

import com.orchestragent.shared.event.DomainEvent;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * A status of a workspace was created, edited, reordered or deleted. It says only which one; readers fetch the
 * statuses again. {@code statusId} is the status that changed (for a reorder, the one that was moved).
 */
public record StatusChanged(UUID eventId, Instant occurredAt, UUID workspaceId, UUID statusId)
        implements DomainEvent {

    public StatusChanged {
        Objects.requireNonNull(eventId, "eventId");
        Objects.requireNonNull(occurredAt, "occurredAt");
        Objects.requireNonNull(workspaceId, "workspaceId");
        Objects.requireNonNull(statusId, "statusId");
    }
}
