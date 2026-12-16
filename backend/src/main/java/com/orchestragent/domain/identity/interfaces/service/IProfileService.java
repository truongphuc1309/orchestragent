package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.valueobject.AvatarFile;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.UUID;

/** What people change about themselves, and their pictures. Every change returns the account as it is afterwards. */
public interface IProfileService {

    User update(UserId id, ProfileChange change);

    /** Checks and stores the picture; it replaces the old one at once. */
    User changeAvatar(UserId id, byte[] content);

    /** Back to no picture; fine when there is none. */
    User removeAvatar(UserId id);

    /** A person's current picture. Any other ID, also of an old picture, is not found. */
    AvatarFile avatar(UserId owner, UUID avatarId);
}
