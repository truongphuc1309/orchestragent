package com.orchestragent.application.identity;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.SignInRefusalReason;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.ISignInService;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.identity.valueobject.GoogleIdentity;
import com.orchestragent.domain.identity.valueobject.ISignInResult;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Clock;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.transaction.annotation.Transactional;

/** A completed Google sign-in: checks the identity, then creates or updates the account (keyed by subject). */
public class SignInService implements ISignInService {

    private final IUserRepository users;
    private final Supplier<AllowedDomains> allowedDomains;
    private final Clock clock;
    private final Supplier<UUID> ids;

    public SignInService(IUserRepository users, Supplier<AllowedDomains> allowedDomains, Clock clock,
                         Supplier<UUID> ids) {
        this.users = users;
        this.allowedDomains = allowedDomains;
        this.clock = clock;
        this.ids = ids;
    }

    @Override
    @Transactional
    public ISignInResult googleSucceeded(GoogleIdentity identity) {
        if (!identity.hasUsableEmail()) {
            return new ISignInResult.Refused(SignInRefusalReason.UNVERIFIED_EMAIL);
        }
        if (!allowedDomains.get().allows(identity.email())) {
            return new ISignInResult.Refused(SignInRefusalReason.DOMAIN_NOT_ALLOWED);
        }
        User user = users.findByGoogleSubject(identity.subject())
                // Only the email follows Google: the name, bio and avatar belong to the person.
                .map(existing -> new User(existing.id(), existing.googleSubject(), identity.email(),
                        existing.displayName(), existing.bio(), existing.avatar(), existing.createdAt()))
                .orElseGet(() -> new User(new UserId(ids.get()), identity.subject(), identity.email(),
                        identity.displayName(), clock.instant()));
        return new ISignInResult.SignedIn(users.save(user));
    }
}
