package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.enums.SignInRefusalReason;

public sealed interface ISignInResult {

    record SignedIn(User user) implements ISignInResult {
    }

    record Refused(SignInRefusalReason reason) implements ISignInResult {
    }
}
