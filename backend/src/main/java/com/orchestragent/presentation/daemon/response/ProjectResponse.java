package com.orchestragent.presentation.daemon.response;

import com.orchestragent.domain.issue.entity.Project;
import java.time.Instant;
import java.util.UUID;

/** Wire record of the daemon API; follows contracts/daemon-api.yaml. */
public record ProjectResponse(UUID id, String key, String name, String description, boolean archived, int issueCount,
                              Instant createdAt) {

    public static ProjectResponse of(Project p, int issueCount) {
        return new ProjectResponse(p.id().value(), p.key().value(), p.name().value(), p.description().value(),
                p.isArchived(), issueCount, p.createdAt());
    }
}
