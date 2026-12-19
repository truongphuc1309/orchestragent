package com.orchestragent.infrastructure.persistence.identity.db;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.shared.enums.ImageType;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.infrastructure.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Optional;
import java.util.UUID;

/** Row of identity.users. Only the persistence adapter sees it; the rest of the app works with the domain User. */
@Entity
@Table(schema = "identity", name = "users")
class UserEntity extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "google_subject", nullable = false, unique = true, updatable = false)
    private String googleSubject;

    @Column(name = "email", nullable = false)
    private String email;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "bio", nullable = false)
    private String bio;

    @Column(name = "avatar_id")
    private UUID avatarId;

    @Column(name = "avatar_type")
    private String avatarType;

    protected UserEntity() {
    }

    User toDomain() {
        return new User(new UserId(id), googleSubject, email, displayName, bio, avatar(), createdAt());
    }

    Optional<Avatar> avatar() {
        return Optional.ofNullable(avatarId).map(a -> new Avatar(a, ImageType.ofMediaType(avatarType)));
    }
}
