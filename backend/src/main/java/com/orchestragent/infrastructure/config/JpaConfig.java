package com.orchestragent.infrastructure.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

/**
 * Spring Data JPA repositories live only in the persistence adapters ({@code infrastructure/persistence}). Tables are
 * created by Flyway (FlywayMigrations); Hibernate only validates the mapping ({@code ddl-auto: validate}).
 */
@Configuration(proxyBeanMethods = false)
@EnableJpaRepositories(basePackages = "com.orchestragent.infrastructure.persistence")
public class JpaConfig {
}
