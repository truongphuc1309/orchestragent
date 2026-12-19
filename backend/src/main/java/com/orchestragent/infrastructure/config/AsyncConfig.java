package com.orchestragent.infrastructure.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Event listeners ({@code @ApplicationModuleListener}) run after the commit on their own thread, so a slow or failing
 * listener never fails the request that published the event; scheduled jobs run beside them.
 */
@Configuration(proxyBeanMethods = false)
@EnableAsync
@EnableScheduling
public class AsyncConfig {
}
