package com.orchestragent.domain.identity.interfaces.service;

import com.orchestragent.domain.identity.enums.Audience;
import com.orchestragent.domain.identity.valueobject.TokenPair;

/** Refresh of the browser and of the CLI, limited per address (design D9). */
public interface ISessionService {

    TokenPair refresh(String refreshToken, Audience audience, String ipAddress);
}
