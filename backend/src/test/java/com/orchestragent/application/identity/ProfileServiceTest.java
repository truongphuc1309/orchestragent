package com.orchestragent.application.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.enums.ImageType;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.exception.StorageUnavailableException;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.support.IdentityFakes.InMemoryUsers;
import com.orchestragent.support.InMemoryFileStorage;
import com.orchestragent.support.Pictures;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;

class ProfileServiceTest {

    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryFileStorage files = new InMemoryFileStorage();
    private final ProfileService profiles = new ProfileService(users, files);
    private final UserId ada = users.add("sub-1", "ada@example.com").id();

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    private String key(Avatar avatar) {
        return "identity/avatars/" + ada + "/" + avatar.id();
    }

    @Test
    void onlyTheGivenPartsOfTheProfileChange() {
        assertThat(profiles.update(ada, ProfileChange.of("Countess", null)).displayName()).isEqualTo("Countess");
        User both = profiles.update(ada, ProfileChange.of(null, "First programmer"));
        assertThat(both.displayName()).isEqualTo("Countess");
        assertThat(both.bio()).isEqualTo("First programmer");
        assertThat(both.email()).isEqualTo("ada@example.com");
    }

    @Test
    void aNewPictureReplacesTheOldOneAndItsFile() {
        Avatar first = profiles.changeAvatar(ada, Pictures.png("1")).avatar().orElseThrow();
        Avatar second = profiles.changeAvatar(ada, Pictures.webp("2")).avatar().orElseThrow();
        assertThat(second.type()).isEqualTo(ImageType.WEBP);
        assertThat(files.files).containsOnlyKeys(key(second));
        assertThat(profiles.avatar(ada, second.id()).content()).isEqualTo(Pictures.webp("2"));
        failsWith("not_found", () -> profiles.avatar(ada, first.id()));
    }

    @Test
    void aFileThatIsNotAPictureChangesNothing() {
        Avatar first = profiles.changeAvatar(ada, Pictures.png("1")).avatar().orElseThrow();
        failsWith("avatar.unsupported_type", () -> profiles.changeAvatar(ada, Pictures.svg()));
        assertThat(users.findById(ada).orElseThrow().avatar()).contains(first);
        assertThat(files.files).containsOnlyKeys(key(first));
    }

    @Test
    void withoutTheStoreTheOldPictureStays() {
        Avatar first = profiles.changeAvatar(ada, Pictures.png("1")).avatar().orElseThrow();
        files.down = true;
        assertThatThrownBy(() -> profiles.changeAvatar(ada, Pictures.png("2")))
                .isInstanceOf(StorageUnavailableException.class);
        assertThat(users.findById(ada).orElseThrow().avatar()).contains(first);
    }

    @Test
    void aFailedDatabaseWriteLeavesNoNewFile() {
        Avatar first = profiles.changeAvatar(ada, Pictures.png("1")).avatar().orElseThrow();
        users.failAvatarChanges = true;
        assertThatThrownBy(() -> profiles.changeAvatar(ada, Pictures.png("2")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(files.files).containsOnlyKeys(key(first));
    }

    @Test
    void anOldFileThatCannotBeDeletedDoesNotUndoTheChange() {
        profiles.changeAvatar(ada, Pictures.png("1"));
        files.deletesFail = true;
        Avatar second = profiles.changeAvatar(ada, Pictures.png("2")).avatar().orElseThrow();
        assertThat(users.findById(ada).orElseThrow().avatar()).contains(second);
        assertThat(profiles.removeAvatar(ada).avatar()).isEmpty();
    }

    @Test
    void removingDeletesTheFileAndMayBeRepeated() {
        profiles.changeAvatar(ada, Pictures.png("1"));
        assertThat(profiles.removeAvatar(ada).avatar()).isEmpty();
        assertThat(files.files).isEmpty();
        assertThat(profiles.removeAvatar(ada).avatar()).isEmpty();
    }

    @Test
    void unknownPeopleAndPicturesAreNotFound() {
        UUID picture = profiles.changeAvatar(ada, Pictures.png("1")).avatar().orElseThrow().id();
        failsWith("not_found", () -> profiles.avatar(new UserId(UUID.randomUUID()), picture));
        failsWith("not_found", () -> profiles.avatar(ada, UUID.randomUUID()));
        files.files.clear();
        failsWith("not_found", () -> profiles.avatar(ada, picture));
    }

    @Test
    void anAccountThatIsGoneIsSignedOutAndStoresNothing() {
        UserId gone = new UserId(UUID.randomUUID());
        failsWith("auth.unauthenticated", () -> profiles.update(gone, ProfileChange.of("X", null)));
        failsWith("auth.unauthenticated", () -> profiles.changeAvatar(gone, Pictures.png("1")));
        failsWith("auth.unauthenticated", () -> profiles.removeAvatar(gone));
        assertThat(files.files).isEmpty();
    }
}
