package com.orchestragent.infrastructure.persistence.identity.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.support.IntegrationTest;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;

/** identity/V3 on a schema that already has accounts, in a scratch schema. */
class ProfileMigrationIT extends IntegrationTest {

    private static final String SCHEMA = "identity_v3_check";

    @Autowired
    DataSource dataSource;

    private FluentConfiguration flyway() {
        return Flyway.configure().dataSource(dataSource).schemas(SCHEMA).locations("classpath:db/migration/identity");
    }

    @AfterEach
    void dropSchema() {
        jdbc.sql("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE").update();
    }

    @Test
    void existingAccountsGetAnEmptyBioAndNoPicture() {
        flyway().target("2").load().migrate();
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO " + SCHEMA + ".users (id, google_subject, email, display_name, created_at, created_by,"
                + " updated_at, updated_by) VALUES (?, 's', 'a@b.c', 'Ada', now(), 'system', now(), 'system')")
                .param(id).update();

        flyway().load().migrate();

        var row = jdbc.sql("SELECT * FROM " + SCHEMA + ".users WHERE id = ?").param(id).query().singleRow();
        assertThat(row).containsEntry("display_name", "Ada").containsEntry("bio", "")
                .containsEntry("avatar_id", null).containsEntry("avatar_type", null);
        assertThatThrownBy(() -> jdbc.sql("UPDATE " + SCHEMA + ".users SET avatar_id = ?").param(id).update())
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.sql("UPDATE " + SCHEMA + ".users SET avatar_id = ?, avatar_type = 'image/gif'")
                .param(id).update()).isInstanceOf(DataIntegrityViolationException.class);
    }
}
