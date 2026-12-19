package com.orchestragent.infrastructure.security;

import com.orchestragent.domain.identity.interfaces.service.ISessionService;
import com.orchestragent.domain.identity.interfaces.service.ISignInService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.infrastructure.security.oauth.CookieAuthorizationRequestRepository;
import com.orchestragent.infrastructure.security.oauth.DiscardingAuthorizedClientRepository;
import com.orchestragent.infrastructure.security.oauth.GoogleSignInHandlers;
import com.orchestragent.infrastructure.security.oauth.ReturnToAuthorizationRequestResolver;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.savedrequest.NullRequestCache;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import tools.jackson.databind.json.JsonMapper;

/**
 * Three filter chains (design D4, D7): the daemon API (Bearer access token, audience machine, no cookie, no CSRF),
 * the CLI sign-in endpoints (no session at all), and the browser (cookie access token, audience web, CSRF on writes,
 * Google sign-in). None of them creates an HTTP session.
 */
@Configuration(proxyBeanMethods = false)
public class SecurityConfig {

    @Bean
    ProblemResponses problemResponses(JsonMapper json) {
        return new ProblemResponses(json);
    }

    @Bean
    SessionCookies sessionCookies(AuthProperties properties) {
        return new SessionCookies(properties.cookieSecure());
    }

    @Bean
    @Order(1)
    SecurityFilterChain daemonApi(HttpSecurity http, ITokenService tokens, ProblemResponses problems) throws Exception {
        ProblemEntryPoint entryPoint = new ProblemEntryPoint(problems);
        stateless(http.securityMatcher("/api/daemon/**"))
                .csrf(c -> c.disable())
                .addFilterBefore(AccessTokenFilter.fromBearer(tokens, problems), AnonymousAuthenticationFilter.class)
                .exceptionHandling(e -> e.authenticationEntryPoint(entryPoint).accessDeniedHandler(entryPoint))
                .authorizeHttpRequests(a -> a.anyRequest().authenticated());
        return http.build();
    }

    @Bean
    @Order(2)
    SecurityFilterChain cliSignIn(HttpSecurity http) throws Exception {
        var paths = PathPatternRequestMatcher.withDefaults();
        stateless(http.securityMatcher(new OrRequestMatcher(
                paths.matcher(HttpMethod.POST, "/api/auth/device"),
                paths.matcher(HttpMethod.POST, "/api/auth/device/token"),
                paths.matcher(HttpMethod.POST, "/api/auth/token/refresh"),
                paths.matcher(HttpMethod.POST, "/api/auth/token/revoke"))))
                .csrf(c -> c.disable())
                .authorizeHttpRequests(a -> a.anyRequest().permitAll());
        return http.build();
    }

    @Bean
    @Order(3)
    SecurityFilterChain browser(HttpSecurity http, ITokenService tokens, ISessionService sessions,
                                ISignInService signIn, SessionCookies cookies, ProblemResponses problems,
                                ClientRegistrationRepository registrations, AuthProperties properties, JsonMapper json,
                                Clock clock) throws Exception {
        ProblemEntryPoint entryPoint = new ProblemEntryPoint(problems);
        GoogleSignInHandlers handlers = new GoogleSignInHandlers(signIn, tokens, cookies, properties.baseUrl());
        stateless(http)
                .csrf(c -> c.spa())
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)
                .addFilterAfter(new BrowserSessionFilter(sessions, tokens, cookies, problems), CsrfFilter.class)
                .addFilterBefore(AccessTokenFilter.fromCookie(tokens, problems), AnonymousAuthenticationFilter.class)
                .oauth2Login(o -> o
                        .loginPage("/sign-in")
                        .authorizationEndpoint(a -> a
                                .authorizationRequestRepository(new CookieAuthorizationRequestRepository(
                                        properties.jwtSecret(), properties.cookieSecure(), json, clock))
                                .authorizationRequestResolver(new ReturnToAuthorizationRequestResolver(registrations)))
                        .authorizedClientRepository(new DiscardingAuthorizedClientRepository())
                        .successHandler(handlers)
                        .failureHandler(handlers))
                .exceptionHandling(e -> e.authenticationEntryPoint(entryPoint).accessDeniedHandler(entryPoint))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/actuator/health").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll());
        return http.build();
    }

    private static HttpSecurity stateless(HttpSecurity http) throws Exception {
        return http
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .securityContext(c -> c.securityContextRepository(new RequestAttributeSecurityContextRepository()))
                .requestCache(c -> c.requestCache(new NullRequestCache()))
                .logout(l -> l.disable())
                .formLogin(f -> f.disable())
                .httpBasic(b -> b.disable());
    }
}
