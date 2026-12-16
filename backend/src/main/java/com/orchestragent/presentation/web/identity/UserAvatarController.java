package com.orchestragent.presentation.web.identity;

import com.orchestragent.domain.identity.interfaces.service.IProfileService;
import com.orchestragent.domain.identity.valueobject.AvatarFile;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * People's pictures, for anyone signed in to the web app. The file came from a person, so the browser is told its
 * checked type, not to guess another one, and to run nothing in it. A new upload has a new address: cache for good.
 */
@RestController
class UserAvatarController {

    private static final CacheControl FOR_GOOD = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable();

    private final IProfileService profiles;

    UserAvatarController(IProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping("/api/users/{userId}/avatar/{avatarId}")
    ResponseEntity<byte[]> avatar(@PathVariable UUID userId, @PathVariable UUID avatarId) {
        AvatarFile file = profiles.avatar(new UserId(userId), avatarId);
        return ResponseEntity.ok()
                .cacheControl(FOR_GOOD)
                .contentType(MediaType.parseMediaType(file.type().mediaType()))
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .body(file.content());
    }
}
