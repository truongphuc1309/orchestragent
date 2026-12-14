package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.valueobject.GoogleIdentity;
import com.orchestragent.domain.identity.valueobject.ISignInResult;

/** A completed Google sign-in: checks the identity, then creates or updates the account (keyed by subject). */
public interface ISignInService {

    ISignInResult googleSucceeded(GoogleIdentity identity);
}
