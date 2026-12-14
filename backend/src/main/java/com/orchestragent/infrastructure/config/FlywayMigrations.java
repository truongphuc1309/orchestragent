package com.orchestragent.infrastructure.config;

import java.util.List;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;

/**
 * Runs Flyway once per schema, in a fixed order, each with its own location and history table, so that every
 * business area keeps its own migrations (see .claude/rules/backend-structure.md, "Database").
 */
public final class FlywayMigrations {

    /** Migration order: platform first, then the business areas. */
    public static final List<String> SCHEMAS = List.of("platform", "identity", "workspace", "issue", "agent", "inbox");

    private final DataSource dataSource;

    public FlywayMigrations(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    public void migrate() {
        for (String schema : SCHEMAS) {
            Flyway.configure()
                    .dataSource(dataSource)
                    .schemas(schema)
                    .createSchemas(true)
                    .table("flyway_schema_history")
                    .locations("classpath:db/migration/" + schema)
                    .failOnMissingLocations(false)
                    .load()
                    .migrate();
        }
    }
}
