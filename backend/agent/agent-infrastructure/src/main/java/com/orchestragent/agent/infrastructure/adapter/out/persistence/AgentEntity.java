package com.orchestragent.agent.infrastructure.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "agent", name = "agents")
class AgentEntity {

    @Id
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String instructions;

    @Column(name = "runtime_id", nullable = false)
    private UUID runtimeId;

    private String model;

    /** Lower-case code (low, medium, high, xhigh, max), or null for the tool's default. */
    private String effort;

    /** The code the tool takes (plan, acceptEdits, ...), or null for the computer's setting. */
    @Column(name = "permission_mode")
    private String permissionMode;

    /** Read here, written only by the avatar statement of the repository (never by an edit of the agent). */
    @Column(name = "avatar_id", insertable = false, updatable = false)
    private UUID avatarId;

    @Column(name = "avatar_type", insertable = false, updatable = false)
    private String avatarType;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "archived_at")
    private Instant archivedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AgentEntity() {
    }

    AgentEntity(
            UUID id,
            UUID workspaceId,
            String name,
            String instructions,
            UUID runtimeId,
            String model,
            String effort,
            String permissionMode,
            UUID createdBy,
            Instant archivedAt,
            Instant createdAt) {
        this.id = id;
        this.workspaceId = workspaceId;
        this.name = name;
        this.instructions = instructions;
        this.runtimeId = runtimeId;
        this.model = model;
        this.effort = effort;
        this.permissionMode = permissionMode;
        this.createdBy = createdBy;
        this.archivedAt = archivedAt;
        this.createdAt = createdAt;
    }

    /** Copies the fields that can change after creation. */
    void update(
            String name,
            String instructions,
            UUID runtimeId,
            String model,
            String effort,
            String permissionMode,
            Instant archivedAt) {
        this.name = name;
        this.instructions = instructions;
        this.runtimeId = runtimeId;
        this.model = model;
        this.effort = effort;
        this.permissionMode = permissionMode;
        this.archivedAt = archivedAt;
    }

    String getEffort() {
        return effort;
    }

    String getPermissionMode() {
        return permissionMode;
    }

    UUID getAvatarId() {
        return avatarId;
    }

    String getAvatarType() {
        return avatarType;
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

    String getInstructions() {
        return instructions;
    }

    UUID getRuntimeId() {
        return runtimeId;
    }

    String getModel() {
        return model;
    }

    UUID getCreatedBy() {
        return createdBy;
    }

    Instant getArchivedAt() {
        return archivedAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
