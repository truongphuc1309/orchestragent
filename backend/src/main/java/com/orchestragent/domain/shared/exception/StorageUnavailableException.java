package com.orchestragent.domain.shared.exception;

import com.orchestragent.domain.shared.enums.ErrorKind;
import java.time.Duration;

/** The file storage cannot be reached or refused the request: try again later. */
public class StorageUnavailableException extends DomainException {

    public StorageUnavailableException(Throwable cause) {
        super(ErrorKind.UNAVAILABLE, "storage.unavailable", "Files cannot be stored or read right now; try again shortly.",
                Duration.ofSeconds(5));
        initCause(cause);
    }
}
