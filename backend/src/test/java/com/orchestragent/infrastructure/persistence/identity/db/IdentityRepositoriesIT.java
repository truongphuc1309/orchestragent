package com.orchestragent.infrastructure.persistence.identity.db;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository.Connected;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Pictures;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** The Spring Data JPA adapters of identity.users and identity.machines, against Postgres. */
class IdentityRepositoriesIT extends IntegrationTest {

    @Autowired
    IUserRepository users;

    @Autowired
    IMachineRepository machines;

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00.123456Z");

    @Test
    void savingAKnownGoogleAccountTakesTheNewEmailAndKeepsEverythingElse() {
        String subject = "sub-" + UUID.randomUUID();
        User first = users.save(new User(new UserId(IdUtil.newV7()), subject, "ada@example.com", "Ada", T0));
        User again = users.save(new User(new UserId(IdUtil.newV7()), subject, "ada@new.example", "Ada L.",
                T0.plusSeconds(60)));

        assertThat(again.id()).isEqualTo(first.id());
        assertThat(again.createdAt()).isEqualTo(T0);
        assertThat(again.email()).isEqualTo("ada@new.example");
        // Only the email follows Google (OpenSpec change user-profile): the name belongs to the person.
        assertThat(again.displayName()).isEqualTo("Ada");
        assertThat(users.findById(first.id())).contains(again);
        assertThat(users.findByGoogleSubject(subject)).contains(again);
        assertThat(users.findByGoogleSubject("sub-unknown-" + UUID.randomUUID())).isEmpty();
    }

    @Test
    void severalAccountsAreReadAtOnceAndUnknownIdsAreLeftOut() {
        UserId ada = user();
        UserId bob = user();
        List<User> found = users.findAllById(List.of(ada, bob, ada, new UserId(UUID.randomUUID())));
        assertThat(found).extracting(User::id).containsExactlyInAnyOrder(ada, bob);
    }

    @Test
    void signInProfileAndPictureEachLeaveTheOthersAlone() {
        UserId ada = user();
        String subject = users.findById(ada).orElseThrow().googleSubject();
        Avatar avatar = Avatar.forUpload(Pictures.webp("1"));

        assertThat(users.findById(ada).orElseThrow().bio()).isEmpty();
        assertThat(users.replaceAvatar(ada, Optional.of(avatar))).isEmpty();
        users.updateProfile(ada, ProfileChange.of("Countess", "First\nprogrammer"));
        users.save(new User(new UserId(IdUtil.newV7()), subject, "new@example.com", "Google Name", T0));

        User stored = users.findById(ada).orElseThrow();
        assertThat(stored.displayName()).isEqualTo("Countess");
        assertThat(stored.bio()).isEqualTo("First\nprogrammer");
        assertThat(stored.avatar()).contains(avatar);
        assertThat(stored.email()).isEqualTo("new@example.com");

        users.updateProfile(ada, ProfileChange.of(null, ""));
        assertThat(users.findById(ada).orElseThrow().displayName()).isEqualTo("Countess");
        assertThat(users.findById(ada).orElseThrow().bio()).isEmpty();
        users.updateProfile(ada, ProfileChange.of("Ada", null));
        assertThat(users.replaceAvatar(ada, Optional.empty())).contains(avatar);
        assertThat(users.findById(ada).orElseThrow().avatar()).isEmpty();
        assertThat(users.findById(ada).orElseThrow().displayName()).isEqualTo("Ada");
    }

    @Test
    void picturesChangedAtOnceEachReplaceADifferentOne() {
        UserId ada = user();
        Avatar original = Avatar.forUpload(Pictures.png("0"));
        users.replaceAvatar(ada, Optional.of(original));

        List<Avatar> replaced = IntStream.range(0, 6)
                .mapToObj(i -> CompletableFuture.supplyAsync(() -> users.replaceAvatar(ada,
                        Optional.of(Avatar.forUpload(Pictures.png("" + i))))))
                .toList().stream().map(CompletableFuture::join).map(Optional::orElseThrow).toList();

        // Without the row lock two of them could both replace the original, and one file would never be deleted.
        assertThat(replaced).doesNotHaveDuplicates().contains(original);
    }

    @Test
    void manyFirstSignInsOfOneAccountAtOnceMakeOneRowAndAllGetItsId() {
        String subject = "sub-" + UUID.randomUUID();
        List<User> saved = IntStream.range(0, 8)
                .mapToObj(i -> CompletableFuture.supplyAsync(() -> users.save(
                        new User(new UserId(IdUtil.newV7()), subject, "race@example.com", "Race", T0))))
                .toList().stream().map(CompletableFuture::join).toList();

        assertThat(saved).extracting(User::id).containsOnly(saved.getFirst().id());
        assertThat(jdbc.sql("SELECT count(*) FROM identity.users WHERE google_subject = ?").param(subject)
                .query(Long.class).single()).isEqualTo(1L);
    }

    @Test
    void connectingAMachineAgainKeepsItsRowAndReportsTheFamilyItReplaced() {
        UserId ada = user();
        UUID machineId = UUID.randomUUID();
        UUID firstFamily = UUID.randomUUID();
        UUID secondFamily = UUID.randomUUID();

        Connected first = machines.connect(ada, machineId, "laptop", "linux", "0.1.0", firstFamily, T0);
        Connected second = machines.connect(ada, machineId, "laptop-2", "linux", "0.2.0", secondFamily,
                T0.plusSeconds(60));

        assertThat(first.replacedFamily()).isEmpty();
        assertThat(second.replacedFamily()).contains(firstFamily);
        Machine row = second.machine();
        assertThat(row.id()).isEqualTo(first.machine().id());
        assertThat(row.hostname()).isEqualTo("laptop-2");
        assertThat(row.cliVersion()).isEqualTo("0.2.0");
        assertThat(row.familyId()).isEqualTo(secondFamily);
        assertThat(machines.findByFamily(firstFamily)).isEmpty();
        assertThat(machines.findByFamily(secondFamily)).contains(row);
        assertThat(machines.findById(row.id())).contains(row);
    }

    @Test
    void twoLoginsOfOneMachineAtOnceEachReplaceADifferentFamily() {
        UserId ada = user();
        UUID machineId = UUID.randomUUID();
        UUID original = UUID.randomUUID();
        machines.connect(ada, machineId, "laptop", "linux", "0.1.0", original, T0);

        List<Connected> results = IntStream.range(0, 6)
                .mapToObj(i -> CompletableFuture.supplyAsync(() -> machines.connect(ada, machineId, "laptop", "linux",
                        "0.1.0", UUID.randomUUID(), T0.plusSeconds(i + 1))))
                .toList().stream().map(CompletableFuture::join).toList();

        // Without the row lock two of them could both read the original family and neither would revoke the other.
        assertThat(results).extracting(c -> c.replacedFamily().orElseThrow()).doesNotHaveDuplicates();
        assertThat(machines.listByUser(ada)).hasSize(1);
    }

    @Test
    void touchNeedsTheCurrentFamilyAndListingIsNewestFirstAndDeleteRemovesTheRow() {
        UserId ada = user();
        Machine older = machines.connect(ada, UUID.randomUUID(), "old", "linux", "0.1.0", UUID.randomUUID(), T0)
                .machine();
        Machine newer = machines.connect(ada, UUID.randomUUID(), "new", "macos", "0.1.0", UUID.randomUUID(),
                T0.plusSeconds(60)).machine();

        Instant later = T0.plusSeconds(3600);
        assertThat(machines.touch(older.id(), UUID.randomUUID(), later)).isFalse();
        assertThat(machines.touch(older.id(), older.familyId(), later)).isTrue();
        assertThat(machines.findById(older.id()).orElseThrow().lastSeenAt()).isEqualTo(later);
        assertThat(machines.listByUser(ada)).extracting(Machine::id).containsExactly(newer.id(), older.id());
        assertThat(machines.listByUser(user())).isEmpty();

        machines.delete(older.id());
        assertThat(machines.findById(older.id())).isEmpty();
        assertThat(machines.touch(older.id(), older.familyId(), later)).isFalse();
        assertThat(machines.listByUser(ada)).extracting(Machine::id).containsExactly(newer.id());
    }

    @Test
    void aUserRowIsWrittenByTheSystemWhenNobodyIsSignedIn() {
        UserId ada = user();
        Audit audit = audit("users", ada.value());
        assertThat(audit.createdAt()).isEqualTo(T0);
        assertThat(audit.createdBy()).isEqualTo("system");
        assertThat(audit.updatedBy()).isEqualTo("system");
    }

    @Test
    void aMachineIsCreatedByItsOwnerAndAnAutomaticRenewalIsTheSystems() {
        UserId ada = user();
        UUID machineId = UUID.randomUUID();
        Machine first = machines.connect(ada, machineId, "laptop", "linux", "0.1.0", UUID.randomUUID(), T0).machine();
        assertThat(audit("machines", first.id())).isEqualTo(new Audit(T0, ada.toString(), T0, ada.toString()));

        Instant renewed = T0.plusSeconds(60);
        machines.touch(first.id(), first.familyId(), renewed);
        assertThat(audit("machines", first.id())).isEqualTo(new Audit(T0, ada.toString(), renewed, "system"));

        Instant again = T0.plusSeconds(120);
        machines.connect(ada, machineId, "laptop", "linux", "0.1.0", UUID.randomUUID(), again);
        assertThat(audit("machines", first.id())).isEqualTo(new Audit(T0, ada.toString(), again, ada.toString()));
    }

    private record Audit(Instant createdAt, String createdBy, Instant updatedAt, String updatedBy) {
    }

    private Audit audit(String table, UUID id) {
        return jdbc.sql("SELECT created_at, created_by, updated_at, updated_by FROM identity." + table
                        + " WHERE id = ?").param(id).query((rs, n) -> new Audit(rs.getTimestamp(1).toInstant(), rs.getString(2),
                        rs.getTimestamp(3).toInstant(), rs.getString(4))).single();
    }

    private UserId user() {
        String subject = "sub-" + UUID.randomUUID();
        return users.save(new User(new UserId(IdUtil.newV7()), subject, "p@example.com", "P",
                T0.truncatedTo(ChronoUnit.MICROS))).id();
    }
}
