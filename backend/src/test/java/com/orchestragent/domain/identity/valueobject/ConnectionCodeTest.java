package com.orchestragent.domain.identity.valueobject;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;
import org.junit.jupiter.api.Test;

class ConnectionCodeTest {

    @Test
    void typedCodesAreNormalised() {
        assertThat(ConnectionCode.parse("wdjbmjht")).map(ConnectionCode::display).contains("WDJB-MJHT");
        assertThat(ConnectionCode.parse(" wdjb-MJHT ")).map(ConnectionCode::normalized).contains("WDJBMJHT");
        assertThat(ConnectionCode.parse("WDJB MJHT")).isEqualTo(ConnectionCode.parse("WDJB-MJHT"));
    }

    @Test
    void lettersOutsideTheAlphabetAndWrongLengthsAreRefused() {
        assertThat(ConnectionCode.parse("WDJB-MJHA")).isEmpty();
        assertThat(ConnectionCode.parse("WDJB-MJH0")).isEmpty();
        assertThat(ConnectionCode.parse("WDJB-MJH")).isEmpty();
        assertThat(ConnectionCode.parse("WDJB-MJHTX")).isEmpty();
        assertThat(ConnectionCode.parse(null)).isEmpty();
    }

    @Test
    void generatedCodesUseOnlyTheAlphabet() {
        SecureRandom random = new SecureRandom();
        for (int i = 0; i < 200; i++) {
            String code = ConnectionCode.random(random).display();
            assertThat(code).matches("[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}");
        }
    }
}
