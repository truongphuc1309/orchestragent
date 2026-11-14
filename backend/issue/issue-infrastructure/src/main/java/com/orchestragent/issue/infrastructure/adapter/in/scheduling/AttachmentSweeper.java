package com.orchestragent.issue.infrastructure.adapter.in.scheduling;

import com.orchestragent.issue.application.AttachmentService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Every 10 minutes, deletes uploads that waited a day for a comment or a result and were never taken. */
@Component
class AttachmentSweeper {

    private static final Logger log = LoggerFactory.getLogger(AttachmentSweeper.class);

    private final AttachmentService attachments;

    AttachmentSweeper(AttachmentService attachments) {
        this.attachments = attachments;
    }

    @Scheduled(fixedRate = 600_000, initialDelay = 60_000)
    void sweep() {
        try {
            int count = attachments.deleteExpiredStaged();
            if (count > 0) {
                log.info("Deleted {} unused upload(s)", count);
            }
        } catch (RuntimeException e) {
            log.warn("Deleting unused uploads failed: {}", e.toString());
        }
    }
}
