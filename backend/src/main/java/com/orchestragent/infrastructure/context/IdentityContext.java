package com.orchestragent.infrastructure.context;

import com.orchestragent.application.identity.DeviceAuthorizationService;
import com.orchestragent.application.identity.MachineService;
import com.orchestragent.application.identity.ProfileService;
import com.orchestragent.application.identity.SessionService;
import com.orchestragent.application.identity.SignInService;
import com.orchestragent.application.identity.TokenService;
import com.orchestragent.application.identity.UserService;
import com.orchestragent.domain.identity.interfaces.repository.IDeviceRequestStore;
import com.orchestragent.domain.identity.interfaces.repository.IMachineRepository;
import com.orchestragent.domain.identity.interfaces.repository.IRevocationStore;
import com.orchestragent.domain.identity.interfaces.repository.IUserRepository;
import com.orchestragent.domain.identity.interfaces.service.IDeviceAuthorizationService;
import com.orchestragent.domain.identity.interfaces.service.IMachineService;
import com.orchestragent.domain.identity.interfaces.service.IProfileService;
import com.orchestragent.domain.identity.interfaces.service.ISessionService;
import com.orchestragent.domain.identity.interfaces.service.ISignInService;
import com.orchestragent.domain.identity.interfaces.service.ITokenService;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.identity.policy.SignInLimits;
import com.orchestragent.domain.identity.valueobject.AllowedDomains;
import com.orchestragent.domain.shared.interfaces.gateway.IRateLimiter;
import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import com.orchestragent.domain.shared.util.IdUtil;
import com.orchestragent.infrastructure.security.AuthProperties;
import com.orchestragent.infrastructure.security.JwtTokenCodec;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Creates the use cases of the identity area and hands them out as their domain interfaces. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(AuthProperties.class)
public class IdentityContext {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    SecureRandom secureRandom() {
        return new SecureRandom();
    }

    @Bean
    SignInLimits signInLimits(AuthProperties p) {
        return new SignInLimits(p.deviceStartsPerIpPerHour(), p.wrongCodesPerAccountPerHour(),
                p.refreshesPerIpPerHour(), p.devicePollInterval());
    }

    @Bean
    ITokenService tokenService(AuthProperties p, IRevocationStore revocations, IUserRepository users,
                               IMachineRepository machines, Clock clock) {
        AllowedDomains domains = AllowedDomains.parse(p.allowedDomains());
        Supplier<UUID> random = UUID::randomUUID;
        return new TokenService(new JwtTokenCodec(p.jwtSecret(), p.baseUrl()), revocations, users, machines,
                () -> domains, clock, random);
    }

    @Bean
    ISignInService signInService(AuthProperties p, IUserRepository users, Clock clock) {
        AllowedDomains domains = AllowedDomains.parse(p.allowedDomains());
        return new SignInService(users, () -> domains, clock, IdUtil::newV7);
    }

    @Bean
    ISessionService sessionService(ITokenService tokens, IRateLimiter limiter, SignInLimits limits) {
        return new SessionService(tokens, limiter, limits);
    }

    @Bean
    IUserService userService(IUserRepository users) {
        return new UserService(users);
    }

    @Bean
    IProfileService profileService(IUserRepository users, IFileStorage files) {
        return new ProfileService(users, files);
    }

    @Bean
    IMachineService machineService(IMachineRepository machines, IUserRepository users, ITokenService tokens) {
        return new MachineService(machines, users, tokens);
    }

    @Bean
    IDeviceAuthorizationService deviceAuthorizationService(IDeviceRequestStore requests, IMachineRepository machines,
                                                           IUserRepository users, ITokenService tokens,
                                                           IRateLimiter limiter, SignInLimits limits, Clock clock,
                                                           SecureRandom random) {
        return new DeviceAuthorizationService(requests, machines, users, tokens, limiter, limits, clock, random,
                UUID::randomUUID);
    }
}
