package com.orchestragent.infrastructure.persistence.workspace.db;

import com.orchestragent.domain.shared.enums.ImageType;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceKey;
import com.orchestragent.domain.workspace.valueobject.WorkspaceName;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Optional;
import java.util.UUID;

/** Row of workspace.workspaces. */
@Entity
@Table(schema = "workspace", name = "workspaces")
class WorkspaceEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "key", nullable = false, updatable = false)
    private String key;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "avatar_id")
    private UUID avatarId;

    @Column(name = "avatar_type")
    private String avatarType;

    protected WorkspaceEntity() {
    }

    Workspace toDomain() {
        return new Workspace(new WorkspaceId(id), new WorkspaceKey(key), new WorkspaceName(name), avatar(), createdAt());
    }

    Optional<Avatar> avatar() {
        return Optional.ofNullable(avatarId).map(a -> new Avatar(a, ImageType.ofMediaType(avatarType)));
    }
}
