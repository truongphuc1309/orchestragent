package com.orchestragent.presentation.scheduling;

import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Hands events whose listener failed (a mail server that was down) to their listeners again. Only failed ones: an
 * event whose listener is still running (waiting on a slow mail server) is left alone, or one invitation would be
 * emailed several times. Listeners are idempotent, so a repeat after a crash does no harm (design D5).
 */
@Component
class FailedPublicationsJob {

    private static final Logger log = LoggerFactory.getLogger(FailedPublicationsJob.class);

    private final FailedEventPublications publications;
    private final Duration olderThan;

    FailedPublicationsJob(FailedEventPublications publications,
                              @Value("${orchestragent.events.resubmit-older-than:PT1M}") Duration olderThan) {
        this.publications = publications;
        this.olderThan = olderThan;
    }

    @Scheduled(fixedDelayString = "${orchestragent.events.resubmit-every:PT1M}",
            initialDelayString = "${orchestragent.events.resubmit-every:PT1M}")
    void resubmit() {
        try {
            publications.resubmit(ResubmissionOptions.defaults().withMinAge(olderThan));
        } catch (RuntimeException e) {
            log.warn("Failed event publications could not be resubmitted: {}", e.toString());
        }
    }
}
