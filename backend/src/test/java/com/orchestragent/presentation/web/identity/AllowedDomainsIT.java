package com.orchestragent.presentation.web.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.IntegrationTest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "orchestragent.auth.allowed-domains=company.com")
class AllowedDomainsIT extends IntegrationTest {

    @Test
    void anAccountOfAnotherDomainIsRefusedAndNoAccountIsCreated() {
        BrowserClient b = browser();
        String subject = "sub-" + UUID.randomUUID();
        HttpResponse<String> done = b.signInWithGoogle(subject, BrowserClient.claims("eve@gmail.com", true, "Eve"), "/");
        assertThat(done.headers().firstValue("Location"))
                .hasValue("http://localhost:5173/sign-in?error=domain_not_allowed");
        assertThat(b.cookies()).doesNotContainKeys("oa_access", "oa_refresh");
        assertThat(jdbc.sql("select count(*) from identity.users where google_subject = ?").param(subject)
                .query(Integer.class).single()).isZero();
    }

    @Test
    void anAllowedDomainSignsInIgnoringCase() {
        BrowserClient b = browser();
        b.signInWithGoogle("sub-" + UUID.randomUUID(), BrowserClient.claims("ada@Company.COM", true, "Ada"), "/");
        assertThat(b.get("/api/me").statusCode()).isEqualTo(200);
    }

    @Test
    void anAccountWhoseEmailLeftTheDomainCannotRenewItsSession() {
        BrowserClient b = browser();
        String subject = "sub-" + UUID.randomUUID();
        b.signInWithGoogle(subject, BrowserClient.claims("ada@company.com", true, "Ada"), "/");
        jdbc.sql("update identity.users set email = 'ada@gmail.com' where google_subject = ?").param(subject).update();
        HttpResponse<String> refresh = b.post("/api/auth/refresh");
        assertThat(refresh.statusCode()).isEqualTo(401);
        assertThat(refresh.body()).contains("auth.unauthenticated");
    }
}
