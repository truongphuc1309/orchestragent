package com.orchestragent.domain.identity.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.identity.enums.DeviceState;
import com.orchestragent.domain.identity.enums.PollOutcome;
import com.orchestragent.domain.identity.valueobject.ConnectionCode;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DeviceRequestTest {

    private static final Instant T = Instant.parse("2026-12-13T10:00:00Z");
    private static final UserId ADA = new UserId(UUID.randomUUID());

    private static DeviceRequest pending() {
        return DeviceRequest.start(UUID.randomUUID(), "host", "linux", "0.1.0", "10.0.0.1",
                ConnectionCode.parse("WDJBMJHT").orElseThrow(), T, Duration.ofSeconds(5));
    }

    @Test
    void aRequestLivesTenMinutes() {
        assertThat(pending().expiresAt()).isEqualTo(T.plus(Duration.ofMinutes(10)));
        assertThat(pending().userCode()).isEqualTo("WDJB-MJHT");
    }

    @Test
    void approvingAPendingRequestRecordsWho() {
        DeviceRequest approved = pending().approve(ADA, T.plusSeconds(30));
        assertThat(approved.state()).isEqualTo(DeviceState.APPROVED);
        assertThat(approved.approvedBy()).isEqualTo(ADA);
    }

    @Test
    void onlyAPendingRequestCanBeDecided() {
        DeviceRequest approved = pending().approve(ADA, T);
        assertThatThrownBy(() -> approved.approve(ADA, T)).isInstanceOf(DomainException.class)
                .extracting("code").isEqualTo("device.not_pending");
        assertThatThrownBy(() -> approved.deny(T)).extracting("code").isEqualTo("device.not_pending");
        assertThatThrownBy(() -> pending().deny(T).approve(ADA, T)).extracting("code").isEqualTo("device.not_pending");
    }

    @Test
    void anExpiredRequestCannotBeApproved() {
        assertThatThrownBy(() -> pending().approve(ADA, T.plus(Duration.ofMinutes(10))))
                .extracting("code").isEqualTo("device.not_found");
    }

    @Test
    void pollingFollowsTheStateAndTheInterval() {
        DeviceRequest.PollResult first = pending().poll(T.plusSeconds(1));
        assertThat(first.outcome()).isEqualTo(PollOutcome.PENDING);
        DeviceRequest.PollResult tooSoon = first.request().poll(T.plusSeconds(3));
        assertThat(tooSoon.outcome()).isEqualTo(PollOutcome.SLOW_DOWN);
        assertThat(tooSoon.request().interval()).isEqualTo(Duration.ofSeconds(10));
        assertThat(tooSoon.request().poll(T.plusSeconds(12)).outcome()).isEqualTo(PollOutcome.SLOW_DOWN);
        assertThat(tooSoon.request().poll(T.plusSeconds(13)).outcome()).isEqualTo(PollOutcome.PENDING);
    }

    @Test
    void finalAnswersUseUpTheRequest() {
        DeviceRequest.PollResult approved = pending().approve(ADA, T).poll(T.plusSeconds(1));
        assertThat(approved.outcome()).isEqualTo(PollOutcome.APPROVED);
        assertThat(approved.usesUpTheRequest()).isTrue();
        assertThat(pending().deny(T).poll(T.plusSeconds(1)).outcome()).isEqualTo(PollOutcome.DENIED);
        assertThat(pending().poll(T.plus(Duration.ofMinutes(11))).outcome()).isEqualTo(PollOutcome.EXPIRED);
        assertThat(pending().poll(T).usesUpTheRequest()).isFalse();
    }
}
