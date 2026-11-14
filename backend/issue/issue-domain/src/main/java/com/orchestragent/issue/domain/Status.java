package com.orchestragent.issue.domain;

import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * A column of the workspace's board: a name, a colour and a {@link StatusCategory}. Statuses belong to one
 * workspace, and people add, rename, recolour, reorder and delete them. {@code position} is the place on the
 * board, counted from 1 without gaps.
 */
public final class Status {

    public static final int MAX_NAME_LENGTH = 30;

    private final StatusId id;
    private final UUID workspaceId;
    private final Instant createdAt;
    private String name;
    private StatusColor color;
    private StatusCategory category;
    private int position;
    private Instant updatedAt;

    public Status(
            StatusId id,
            UUID workspaceId,
            String name,
            StatusColor color,
            StatusCategory category,
            int position,
            Instant createdAt,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id");
        this.workspaceId = Objects.requireNonNull(workspaceId, "workspaceId");
        this.name = Objects.requireNonNull(name, "name");
        this.color = Objects.requireNonNull(color, "color");
        this.category = Objects.requireNonNull(category, "category");
        this.position = position;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt");
    }

    public static Status create(
            UUID workspaceId, String name, StatusColor color, StatusCategory category, int position, Instant now) {
        return new Status(StatusId.generate(), workspaceId, validName(name), color, category, position, now, now);
    }

    /** What a new workspace starts with: To do, In Progress and Done, one per category. */
    public static List<Status> defaults(UUID workspaceId, Instant now) {
        return List.of(
                create(workspaceId, "To do", StatusColor.GRAY, StatusCategory.TODO, 1, now),
                create(workspaceId, "In Progress", StatusColor.BLUE, StatusCategory.IN_PROGRESS, 2, now),
                create(workspaceId, "Done", StatusColor.GREEN, StatusCategory.DONE, 3, now));
    }

    /** Trims the name and checks it is a single line of 1 to {@value #MAX_NAME_LENGTH} characters. */
    public static String validName(String raw) {
        String name = raw == null ? "" : raw.trim();
        if (name.isEmpty() || name.length() > MAX_NAME_LENGTH) {
            throw new ValidationException(
                    "status.invalid_name", "Name must be 1 to " + MAX_NAME_LENGTH + " characters");
        }
        if (name.chars().anyMatch(Character::isISOControl)) {
            throw new ValidationException("status.invalid_name", "Name must be a single line of text");
        }
        return name;
    }

    public boolean rename(String newName, Instant now) {
        String valid = validName(newName);
        if (valid.equals(name)) {
            return false;
        }
        name = valid;
        updatedAt = now;
        return true;
    }

    public boolean recolor(StatusColor newColor, Instant now) {
        Objects.requireNonNull(newColor, "newColor");
        if (newColor == color) {
            return false;
        }
        color = newColor;
        updatedAt = now;
        return true;
    }

    public boolean changeCategory(StatusCategory newCategory, Instant now) {
        Objects.requireNonNull(newCategory, "newCategory");
        if (newCategory == category) {
            return false;
        }
        category = newCategory;
        updatedAt = now;
        return true;
    }

    public boolean placeAt(int newPosition, Instant now) {
        if (newPosition == position) {
            return false;
        }
        position = newPosition;
        updatedAt = now;
        return true;
    }

    public StatusId id() {
        return id;
    }

    public UUID workspaceId() {
        return workspaceId;
    }

    public String name() {
        return name;
    }

    public StatusColor color() {
        return color;
    }

    public StatusCategory category() {
        return category;
    }

    public int position() {
        return position;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
