package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.exception.AuthFailures;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.IProfileService;
import com.orchestragent.domain.identity.valueobject.AvatarFile;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Not transactional as a whole on purpose: each repository call is its own transaction, so no row stays locked while
 * the file storage is asked (OpenSpec change user-profile, design D4).
 */
public class ProfileService implements IProfileService {

    private static final Logger log = LoggerFactory.getLogger(ProfileService.class);

    private final IUserRepository users;
    private final IFileStorage files;

    public ProfileService(IUserRepository users, IFileStorage files) {
        this.users = users;
        this.files = files;
    }

    @Override
    public User update(UserId id, ProfileChange change) {
        users.updateProfile(id, change);
        return require(id);
    }

    @Override
    public User changeAvatar(UserId id, byte[] content) {
        Avatar avatar = Avatar.forUpload(content);
        require(id);
        String key = key(id, avatar.id());
        files.put(key, content, avatar.type().mediaType());
        Optional<Avatar> previous;
        try {
            previous = users.replaceAvatar(id, Optional.of(avatar));
        } catch (RuntimeException e) {
            deleteUnused(key);
            throw e;
        }
        previous.ifPresent(old -> deleteUnused(key(id, old.id())));
        return require(id);
    }

    @Override
    public User removeAvatar(UserId id) {
        require(id);
        users.replaceAvatar(id, Optional.empty()).ifPresent(old -> deleteUnused(key(id, old.id())));
        return require(id);
    }

    @Override
    public AvatarFile avatar(UserId owner, UUID avatarId) {
        return users.findById(owner).flatMap(User::avatar)
                .filter(current -> current.id().equals(avatarId))
                .flatMap(current -> files.read(key(owner, current.id()))
                        .map(content -> new AvatarFile(current.type(), content)))
                .orElseThrow(() -> new DomainException(ErrorKind.NOT_FOUND, "not_found", "No such picture."));
    }

    private User require(UserId id) {
        return users.findById(id).orElseThrow(AuthFailures::unauthenticated);
    }

    /** The change itself already stands (or already failed): a file left behind is only wasted space. */
    private void deleteUnused(String key) {
        try {
            files.delete(key);
        } catch (RuntimeException e) {
            log.warn("The unused file {} could not be deleted: {}", key, e.toString());
        }
    }

    private static String key(UserId id, UUID avatarId) {
        return "identity/avatars/" + id + "/" + avatarId;
    }
}
