package com.orchestragent;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.infrastructure.config.FlywayMigrations;
import com.orchestragent.support.IntegrationTest;
import org.junit.jupiter.api.Test;

class ApplicationIT extends IntegrationTest {

    @Test
    void startsAndCreatesOneSchemaWithItsOwnHistoryPerArea() {
        for (String schema : FlywayMigrations.SCHEMAS) {
            Integer histories = jdbc.sql("""
                    select count(*) from information_schema.tables
                    where table_schema = ? and table_name = 'flyway_schema_history'""")
                    .param(schema).query(Integer.class).single();
            assertThat(histories).as("history table of %s", schema).isEqualTo(1);
        }
        Integer outbox = jdbc.sql("""
                select count(*) from information_schema.tables
                where table_schema = 'platform' and table_name = 'event_publication'""")
                .query(Integer.class).single();
        assertThat(outbox).isEqualTo(1);
    }
}
