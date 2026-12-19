package com.orchestragent.infrastructure.config;

import javax.sql.DataSource;
import org.springframework.boot.jpa.autoconfigure.EntityManagerFactoryDependsOnPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class FlywayConfig {

    @Bean(initMethod = "migrate")
    FlywayMigrations flywayMigrations(DataSource dataSource) {
        return new FlywayMigrations(dataSource);
    }

    /** JPA starts only after every schema is migrated. */
    @Bean
    static EntityManagerFactoryDependsOnPostProcessor entityManagerFactoryDependsOnFlywayMigrations() {
        return new EntityManagerFactoryDependsOnPostProcessor("flywayMigrations");
    }
}
