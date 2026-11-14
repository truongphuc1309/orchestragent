package com.orchestragent.issue.infrastructure.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "issue", name = "statuses")
class StatusEntity {

    @Id
    private UUID id;

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private String name;

    /** Lower-case colour name, for example blue. */
    @Column(nullable = false)
    private String color;

    /** Lower-case category code: todo, in_progress or done. */
    @Column(nullable = false)
    private String category;

    @Column(nullable = false)
    private int position;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected StatusEntity() {
    }

    StatusEntity(
            UUID id,
            UUID workspaceId,
            String name,
            String color,
            String category,
            int position,
            Instant createdAt,
            Instant updatedAt) {
        this.id = id;
        this.workspaceId = workspaceId;
        this.name = name;
        this.color = color;
        this.category = category;
        this.position = position;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    /** Copies the fields that can change after creation. */
    void update(String name, String color, String category, int position, Instant updatedAt) {
        this.name = name;
        this.color = color;
        this.category = category;
        this.position = position;
        this.updatedAt = updatedAt;
    }

    UUID getId() {
        return id;
    }

    UUID getWorkspaceId() {
        return workspaceId;
    }

    String getName() {
        return name;
    }

    String getColor() {
        return color;
    }

    String getCategory() {
        return category;
    }

    int getPosition() {
        return position;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }
}
