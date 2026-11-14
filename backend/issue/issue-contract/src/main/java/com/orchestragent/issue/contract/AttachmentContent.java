package com.orchestragent.issue.contract;

import java.io.IOException;
import java.io.InputStream;
import java.util.Objects;

/** The bytes of an attachment. The reader must close it. */
public record AttachmentContent(String fileName, long sizeBytes, InputStream stream) implements AutoCloseable {

    public AttachmentContent {
        Objects.requireNonNull(fileName, "fileName");
        Objects.requireNonNull(stream, "stream");
    }

    @Override
    public void close() throws IOException {
        stream.close();
    }
}
