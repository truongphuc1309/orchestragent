package com.orchestragent.issue.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StatusRepository {

    /** Inserts a new status or updates an existing one. */
    void save(Status status);

    void delete(Status status);

    Optional<Status> find(UUID workspaceId, StatusId id);

    /** The statuses of the workspace in board order (left to right). */
    List<Status> findAll(UUID workspaceId);

    /** True when another status of the workspace already has this name, ignoring case. */
    boolean nameExists(UUID workspaceId, String name, StatusId except);

    /**
     * Stores the starting statuses of a workspace that has none. Safe to call from two requests at once: a
     * status whose name is already taken is skipped, so the workspace never ends up with duplicates.
     */
    void insertIfAbsent(List<Status> statuses);
}
