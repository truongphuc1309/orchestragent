package com.orchestragent.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.infrastructure.config.FlywayMigrations;
import com.orchestragent.support.IntegrationTest;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Every table says when and by whom its rows were created and changed (backend-structure.md, "Database"). */
class AuditColumnsIT extends IntegrationTest {

    @Test
    void everyTableHasTheFourAuditColumns() {
        List<String> incomplete = jdbc.sql("""
                select t.table_schema || '.' || t.table_name from information_schema.tables t
                where t.table_schema in (:schemas) and t.table_type = 'BASE TABLE'
                  and t.table_name <> 'flyway_schema_history'
                  and (select count(*) from information_schema.columns c
                       where c.table_schema = t.table_schema and c.table_name = t.table_name and c.is_nullable = 'NO'
                         and (c.column_name, c.data_type) in (('created_at', 'timestamp with time zone'),
                             ('updated_at', 'timestamp with time zone'), ('created_by', 'text'), ('updated_by', 'text'))
                      ) <> 4""").param("schemas", FlywayMigrations.SCHEMAS).query(String.class).list();
        assertThat(incomplete).isEmpty();
    }

    @Test
    void anEventPublicationIsTheSystemsAndItsChangeTimeMoves() {
        UUID id = UUID.randomUUID();
        // The columns Spring Modulith writes; it knows nothing of the audit columns.
        jdbc.sql("""
                insert into platform.event_publication (id, listener_id, event_type, serialized_event, publication_date)
                values (?, 'none', 'none', '{}', now())""").param(id).update();
        try {
            jdbc.sql("update platform.event_publication set completion_attempts = 1 where id = ?").param(id).update();
            var row = jdbc.sql("select * from platform.event_publication where id = ?").param(id).query().singleRow();
            assertThat(row).containsEntry("created_by", "system").containsEntry("updated_by", "system");
            assertThat(jdbc.sql("select updated_at > created_at from platform.event_publication where id = ?")
                    .param(id).query(Boolean.class).single()).isTrue();
        } finally {
            jdbc.sql("delete from platform.event_publication where id = ?").param(id).update();
        }
    }
}
