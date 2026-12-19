package com.orchestragent.application.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.identity.enums.SignInRefusalReason;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.identity.valueobject.GoogleIdentity;
import com.orchestragent.domain.identity.valueobject.ISignInResult;
import com.orchestragent.domain.identity.valueobject.ProfileChange;
import com.orchestragent.domain.shared.valueobject.Avatar;
import com.orchestragent.support.IdentityFakes.InMemoryUsers;
import com.orchestragent.support.MutableClock;
import com.orchestragent.support.Pictures;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class SignInServiceTest {

    private final InMemoryUsers users = new InMemoryUsers();
    private final AtomicReference<AllowedDomains> domains = new AtomicReference<>(AllowedDomains.parse(""));
    private final SignInService signIn = new SignInService(users, domains::get, new MutableClock(), UUID::randomUUID);

    @Test
    void aFirstSignInCreatesTheAccount() {
        var result = signIn.googleSucceeded(new GoogleIdentity("sub-1", "ada@example.com", true, "Ada"));
        assertThat(result).isInstanceOf(ISignInResult.SignedIn.class);
        assertThat(users.rows).hasSize(1);
        assertThat(users.findByGoogleSubject("sub-1")).get().extracting("email").isEqualTo("ada@example.com");
    }

    @Test
    void anUnverifiedEmailIsRefusedAndNothingIsCreated() {
        var result = signIn.googleSucceeded(new GoogleIdentity("sub-1", "ada@example.com", false, "Ada"));
        assertThat(result).isEqualTo(new ISignInResult.Refused(SignInRefusalReason.UNVERIFIED_EMAIL));
        assertThat(users.rows).isEmpty();
    }

    @Test
    void aDomainOutsideTheListIsRefusedAndNothingIsCreated() {
        domains.set(AllowedDomains.parse("company.com"));
        var result = signIn.googleSucceeded(new GoogleIdentity("sub-1", "ada@gmail.com", true, "Ada"));
        assertThat(result).isEqualTo(new ISignInResult.Refused(SignInRefusalReason.DOMAIN_NOT_ALLOWED));
        assertThat(users.rows).isEmpty();
        assertThat(signIn.googleSucceeded(new GoogleIdentity("sub-2", "bob@Company.com", true, "Bob")))
                .isInstanceOf(ISignInResult.SignedIn.class);
    }

    @Test
    void aLaterSignInKeepsTheNameBioAndPictureThePersonChose() {
        var first = (ISignInResult.SignedIn) signIn.googleSucceeded(
                new GoogleIdentity("sub-1", "ada@old.com", true, "Ada Lovelace"));
        users.updateProfile(first.user().id(), ProfileChange.of("Countess", "First programmer"));
        Avatar avatar = Avatar.forUpload(Pictures.png("1"));
        users.replaceAvatar(first.user().id(), Optional.of(avatar));
        var again = (ISignInResult.SignedIn) signIn.googleSucceeded(
                new GoogleIdentity("sub-1", "ada@new.com", true, "Ada Lovelace"));
        assertThat(again.user().email()).isEqualTo("ada@new.com");
        assertThat(again.user().displayName()).isEqualTo("Countess");
        assertThat(again.user().bio()).isEqualTo("First programmer");
        assertThat(again.user().avatar()).contains(avatar);
    }

    @Test
    void theAccountFollowsTheGoogleSubjectWhenTheEmailChanges() {
        var first = (ISignInResult.SignedIn) signIn.googleSucceeded(
                new GoogleIdentity("sub-1", "ada@old.com", true, "Ada"));
        var second = (ISignInResult.SignedIn) signIn.googleSucceeded(
                new GoogleIdentity("sub-1", "ada@new.com", true, "Ada L."));
        assertThat(second.user().id()).isEqualTo(first.user().id());
        assertThat(second.user().email()).isEqualTo("ada@new.com");
        // Only the email follows Google (OpenSpec change user-profile): the name belongs to the person.
        assertThat(second.user().displayName()).isEqualTo("Ada");
        assertThat(users.rows).hasSize(1);
    }

    @Test
    void twoGoogleAccountsWithTheSameEmailAreTwoAccounts() {
        var a = (ISignInResult.SignedIn) signIn.googleSucceeded(
                new GoogleIdentity("sub-1", "x@example.com", true, "A"));
        var b = (ISignInResult.SignedIn) signIn.googleSucceeded(
                new GoogleIdentity("sub-2", "x@example.com", true, "B"));
        assertThat(a.user().id()).isNotEqualTo(b.user().id());
        assertThat(users.rows).hasSize(2);
    }
}
