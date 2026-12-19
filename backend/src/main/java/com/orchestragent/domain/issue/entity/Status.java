package com.orchestragent.domain.issue.entity;

import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import java.util.Comparator;
import java.util.Objects;

/** A step an issue moves through. {@code position} orders the statuses of one category; gaps mean nothing. */
public record Status(StatusId id, WorkspaceId workspaceId, StatusName name, StatusColor color, StatusCategory category,
                     int position) {

    /** The order of the board: by category, then by the place in it. */
    public static final Comparator<Status> BOARD_ORDER = Comparator.comparing(Status::category)
            .thenComparing(Status::position);

    public Status {
        Objects.requireNonNull(id);
        Objects.requireNonNull(workspaceId);
        Objects.requireNonNull(name);
        Objects.requireNonNull(color);
        Objects.requireNonNull(category);
    }

    public Status at(int newPosition) {
        return new Status(id, workspaceId, name, color, category, newPosition);
    }
}
