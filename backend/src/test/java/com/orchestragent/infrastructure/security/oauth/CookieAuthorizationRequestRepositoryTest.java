package com.orchestragent.infrastructure.security.oauth;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.MutableClock;
import java.time.Duration;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import tools.jackson.databind.json.JsonMapper;

class CookieAuthorizationRequestRepositoryTest {

    private final MutableClock clock = new MutableClock();
    private final CookieAuthorizationRequestRepository repository = new CookieAuthorizationRequestRepository(
            "0123456789abcdef0123456789abcdef-test", false, JsonMapper.builder().build(), clock);

    private static OAuth2AuthorizationRequest request() {
        return OAuth2AuthorizationRequest.authorizationCode()
                .authorizationUri("https://accounts.google.com/o/oauth2/v2/auth")
                .clientId("client")
                .redirectUri("http://localhost:5173/login/oauth2/code/google")
                .scopes(Set.of("openid", "email"))
                .state("state-1")
                .additionalParameters(p -> p.put("nonce", "hashed-nonce"))
                .attributes(a -> {
                    a.put("registration_id", "google");
                    a.put("nonce", "nonce-1");
                    a.put("code_verifier", "verifier-1");
                    a.put("returnTo", "/w/demo");
                })
                .authorizationRequestUri("https://accounts.google.com/o/oauth2/v2/auth?state=state-1")
                .build();
    }

    @Test
    void theRequestSurvivesTheRoundTrip() {
        OAuth2AuthorizationRequest back = repository.decode(repository.encode(request()));
        assertThat(back).isNotNull();
        assertThat(back.getState()).isEqualTo("state-1");
        assertThat((String) back.getAttribute("code_verifier")).isEqualTo("verifier-1");
        assertThat((String) back.getAttribute("returnTo")).isEqualTo("/w/demo");
        assertThat(back.getRedirectUri()).isEqualTo("http://localhost:5173/login/oauth2/code/google");
    }

    @Test
    void aChangedCookieIsIgnored() {
        String value = repository.encode(request());
        String tampered = (value.charAt(0) == 'e' ? 'f' : 'e') + value.substring(1);
        assertThat(repository.decode(tampered)).isNull();
        assertThat(repository.decode(value + "x")).isNull();
        assertThat(repository.decode("nothing")).isNull();
    }

    @Test
    void theCookieLastsTenMinutes() {
        String value = repository.encode(request());
        clock.advance(Duration.ofMinutes(10).plusSeconds(1));
        assertThat(repository.decode(value)).isNull();
    }
}
