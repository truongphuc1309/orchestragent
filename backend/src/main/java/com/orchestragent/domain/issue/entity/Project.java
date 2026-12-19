package com.orchestragent.domain.issue.entity;

import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.time.Instant;
import java.util.Comparator;
import java.util.Objects;
import java.util.Optional;

/** A group of issues. The key never changes; an archived project is read only until it is restored. */
public record Project(ProjectId id, WorkspaceId workspaceId, ProjectKey key, ProjectName name,
                      ProjectDescription description, Optional<Instant> archivedAt, Instant createdAt) {

    /** Active projects first, then by name, then by key so that equal names keep one order. */
    public static final Comparator<Project> LIST_ORDER = Comparator.comparing(Project::isArchived)
            .thenComparing(p -> p.name().value(), String.CASE_INSENSITIVE_ORDER)
            .thenComparing(p -> p.key().value());

    public Project {
        Objects.requireNonNull(id);
        Objects.requireNonNull(workspaceId);
        Objects.requireNonNull(key);
        Objects.requireNonNull(name);
        Objects.requireNonNull(description);
        Objects.requireNonNull(archivedAt);
        Objects.requireNonNull(createdAt);
    }

    public boolean isArchived() {
        return archivedAt.isPresent();
    }
}
