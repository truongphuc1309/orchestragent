package com.orchestragent.infrastructure.persistence.identity.db;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.valueobject.Bio;
import com.orchestragent.domain.identity.valueobject.DisplayName;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.infrastructure.persistence.CurrentActor;
import java.time.Clock;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * The domain {@link IUserRepository} on Spring Data JPA. Each method joins the caller's transaction, or opens its own
 * (the upsert is a modifying query and needs one).
 */
@Repository
@Transactional
class UserRepository implements IUserRepository {

    private final IUserJpaRepository rows;
    private final Clock clock;
    private final CurrentActor actor;

    UserRepository(IUserJpaRepository rows, Clock clock, CurrentActor actor) {
        this.rows = rows;
        this.clock = clock;
        this.actor = actor;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<User> findById(UserId id) {
        return rows.findById(id.value()).map(UserEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<User> findByGoogleSubject(String googleSubject) {
        return rows.findByGoogleSubject(googleSubject).map(UserEntity::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<User> findAllById(Collection<UserId> ids) {
        return rows.findAllById(ids.stream().map(UserId::value).distinct().toList()).stream()
                .map(UserEntity::toDomain).toList();
    }

    @Override
    public User save(User user) {
        rows.upsert(user.id().value(), user.googleSubject(), user.email(), user.displayName(), user.createdAt(),
                clock.instant(), actor.id());
        return rows.findByGoogleSubject(user.googleSubject()).map(UserEntity::toDomain).orElseThrow();
    }

    @Override
    public void updateProfile(UserId id, ProfileChange change) {
        rows.updateProfile(id.value(), change.displayName().map(DisplayName::value).orElse(null),
                change.bio().map(Bio::value).orElse(null), clock.instant(), actor.id());
    }

    @Override
    public Optional<Avatar> replaceAvatar(UserId id, Optional<Avatar> avatar) {
        Optional<Avatar> previous = rows.lockById(id.value()).orElseThrow().avatar();
        rows.updateAvatar(id.value(), avatar.map(Avatar::id).orElse(null),
                avatar.map(a -> a.type().mediaType()).orElse(null), clock.instant(), actor.id());
        return previous;
    }
}
