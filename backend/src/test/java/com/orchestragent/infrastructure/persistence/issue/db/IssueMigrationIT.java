package com.orchestragent.infrastructure.persistence.issue.db;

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

/** issue/V2 on a schema that already has projects and statuses, in a scratch schema. */
class IssueMigrationIT extends IntegrationTest {

    private static final String SCHEMA = "issue_v2_check";
    private static final String AUDIT = "now(), 'system', now(), 'system'";

    @Autowired
    DataSource dataSource;

    private final UUID workspace = UUID.randomUUID();
    private final UUID project = UUID.randomUUID();
    private final UUID status = UUID.randomUUID();

    private FluentConfiguration flyway() {
        return Flyway.configure().dataSource(dataSource).schemas(SCHEMA).locations("classpath:db/migration/issue");
    }

    @AfterEach
    void dropSchema() {
        jdbc.sql("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE").update();
    }

    private void issue(UUID id, UUID inWorkspace, String key, String priority) {
        jdbc.sql("INSERT INTO " + SCHEMA + ".issues (id, workspace_id, project_id, key, title, description, status_id,"
                + " priority, creator_user_id, created_at, created_by, updated_at, updated_by)"
                + " VALUES (?, ?, ?, ?, 'Work', '', ?, ?, ?, " + AUDIT + ")")
                .params(id, inWorkspace, project, key, status, priority, UUID.randomUUID()).update();
    }

    private void event(UUID issue, String kind, String statusTo, UUID assigneeTo) {
        jdbc.sql("INSERT INTO " + SCHEMA + ".issue_events (id, issue_id, kind, actor_user_id, source, status_from,"
                + " status_to, assignee_to, created_at, created_by, updated_at, updated_by)"
                + " VALUES (?, ?, ?, ?, 'web', cast(? as text), cast(? as text), cast(? as uuid), " + AUDIT + ")")
                .params(UUID.randomUUID(), issue, kind, UUID.randomUUID(), statusTo == null ? null : "To do", statusTo,
                        assigneeTo == null ? null : assigneeTo.toString()).update();
    }

    @Test
    void existingProjectsStartAtOneAndTheRulesOfRowsHold() {
        flyway().target("1").load().migrate();
        jdbc.sql("INSERT INTO " + SCHEMA + ".projects (id, workspace_id, key, name, description, created_at, created_by,"
                + " updated_at, updated_by) VALUES (?, ?, 'WEB', 'Website', '', " + AUDIT + ")")
                .params(project, workspace).update();
        jdbc.sql("INSERT INTO " + SCHEMA + ".statuses (id, workspace_id, name, color, category, position, created_at,"
                + " created_by, updated_at, updated_by) VALUES (?, ?, 'To do', 'grey', 'todo', 0, " + AUDIT + ")")
                .params(status, workspace).update();

        flyway().load().migrate();

        assertThat(jdbc.sql("SELECT next_issue_number FROM " + SCHEMA + ".projects").query(Integer.class).single())
                .isEqualTo(1);
        UUID id = UUID.randomUUID();
        issue(id, workspace, "WEB-1", "none");
        assertThatThrownBy(() -> issue(UUID.randomUUID(), workspace, "WEB-1", "none"))
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("issues_key_unique");
        assertThatThrownBy(() -> issue(UUID.randomUUID(), workspace, "WEB-0", "none"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> issue(UUID.randomUUID(), workspace, "WEB-2", "soon"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> issue(UUID.randomUUID(), UUID.randomUUID(), "WEB-2", "none"))
                .as("a status of another workspace").isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("issues_status_fk");
        assertThatThrownBy(() -> jdbc.sql("DELETE FROM " + SCHEMA + ".statuses").update())
                .isInstanceOf(DataIntegrityViolationException.class);

        event(id, "status", "Done", null);
        event(id, "assignee", null, UUID.randomUUID());
        assertThatThrownBy(() -> event(id, "status", null, null)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> event(id, "assignee", null, null)).as("nobody to nobody")
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> event(id, "assignee", "Done", UUID.randomUUID()))
                .isInstanceOf(DataIntegrityViolationException.class);
        jdbc.sql("DELETE FROM " + SCHEMA + ".issues").update();
        assertThat(jdbc.sql("SELECT count(*) FROM " + SCHEMA + ".issue_events").query(Integer.class).single()).isZero();
    }
}
