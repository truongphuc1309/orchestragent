package com.orchestragent.issue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.testsupport.IntegrationTest;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;

/**
 * Statuses became data of each workspace. These tests run the real migration on issues written in the shape that
 * existed before (in a scratch schema, so the application's own schema is untouched): the seven fixed statuses must
 * fold into To do, In Progress and Done, "in review" and "blocked" must survive as the issue's attention, and cards
 * of columns that merge must keep their order.
 */
class StatusMigrationTest extends IntegrationTest {

    private static final Instant NOW = Instant.parse("2026-01-01T10:00:00Z");

    @Autowired
    private DataSource dataSource;

    private final String schema = "mig_status_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
    private final UUID busy = UUID.randomUUID();
    private final UUID empty = UUID.randomUUID();

    @AfterEach
    void dropScratchSchema() {
        jdbc.sql("DROP SCHEMA IF EXISTS " + schema + " CASCADE").update();
    }

    private Flyway flyway(String target) {
        var config = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .defaultSchema(schema)
                .createSchemas(true)
                .locations("classpath:db/migration/issue");
        return (target == null ? config : config.target(target)).load();
    }

    private void oldIssue(UUID workspace, UUID project, int number, String status, double position) {
        jdbc.sql("INSERT INTO " + schema + ".issues (id, workspace_id, project_id, project_key, number, title, description, "
                        + "status, priority, creator_type, creator_id, position, created_at, updated_at) "
                        + "VALUES (gen_random_uuid(), :ws, :project, 'WEB', :number, :title, '', :status, 'none', 'member', "
                        + "gen_random_uuid(), :position, :at, :at)")
                .param("ws", workspace)
                .param("project", project)
                .param("number", number)
                .param("title", status)
                .param("status", status)
                .param("position", position)
                .param("at", Timestamp.from(NOW))
                .update();
    }

    private UUID oldWorld() {
        flyway("3").migrate();
        UUID project = UUID.randomUUID();
        jdbc.sql("INSERT INTO " + schema + ".projects (id, workspace_id, key, name, description, created_by, created_at, "
                        + "updated_at) VALUES (:id, :ws, 'WEB', 'Web', '', gen_random_uuid(), now(), now())")
                .param("id", project)
                .param("ws", busy)
                .update();
        // Raw positions deliberately run against the merged order: backlog is below todo and blocked above in progress.
        oldIssue(busy, project, 1, "backlog", 5000);
        oldIssue(busy, project, 2, "todo", 1024);
        oldIssue(busy, project, 3, "in_progress", 9000);
        oldIssue(busy, project, 4, "in_review", 2048);
        oldIssue(busy, project, 5, "blocked", 1024);
        oldIssue(busy, project, 6, "done", 3000);
        oldIssue(busy, project, 7, "cancelled", 1024);
        return project;
    }

    @Test
    void theSevenOldStatusesFoldIntoTheThreeStartingOnes() {
        oldWorld();

        flyway(null).migrate();

        assertThat(jdbc.sql("SELECT name, color, category, position FROM " + schema
                                + ".statuses WHERE workspace_id = :ws ORDER BY position")
                        .param("ws", busy)
                        .query()
                        .listOfRows())
                .extracting(row -> row.get("name"), row -> row.get("color"), row -> row.get("category"), row -> row.get("position"))
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("To do", "gray", "todo", 1),
                        org.assertj.core.groups.Tuple.tuple("In Progress", "blue", "in_progress", 2),
                        org.assertj.core.groups.Tuple.tuple("Done", "green", "done", 3));

        List<Map<String, Object>> issues = jdbc.sql("SELECT i.title AS was, s.name AS status, i.attention FROM " + schema
                        + ".issues i JOIN " + schema + ".statuses s ON s.id = i.status_id ORDER BY i.number")
                .query()
                .listOfRows();
        assertThat(issues).extracting(row -> row.get("was"), row -> row.get("status"), row -> row.get("attention"))
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("backlog", "To do", null),
                        org.assertj.core.groups.Tuple.tuple("todo", "To do", null),
                        org.assertj.core.groups.Tuple.tuple("in_progress", "In Progress", null),
                        org.assertj.core.groups.Tuple.tuple("in_review", "In Progress", "review"),
                        org.assertj.core.groups.Tuple.tuple("blocked", "In Progress", "failed"),
                        org.assertj.core.groups.Tuple.tuple("done", "Done", null),
                        org.assertj.core.groups.Tuple.tuple("cancelled", "Done", null));
    }

    @Test
    void cardsOfColumnsThatMergeKeepTheirOrder() {
        oldWorld();

        flyway(null).migrate();

        assertThat(column("To do")).containsExactly("backlog", "todo");
        assertThat(column("In Progress")).containsExactly("in_progress", "in_review", "blocked");
        assertThat(column("Done")).containsExactly("done", "cancelled");
    }

    private List<String> column(String status) {
        return jdbc.sql("SELECT i.title FROM " + schema + ".issues i JOIN " + schema
                        + ".statuses s ON s.id = i.status_id WHERE s.name = :name ORDER BY i.position")
                .param("name", status)
                .query(String.class)
                .list();
    }

    @Test
    void aWorkspaceWithoutIssuesGetsNoStatusesYetAndTheOldColumnIsGone() {
        oldWorld();

        flyway(null).migrate();

        assertThat(jdbc.sql("SELECT count(*) FROM " + schema + ".statuses WHERE workspace_id = :ws")
                        .param("ws", empty)
                        .query(Long.class)
                        .single())
                .isZero();
        assertThat(jdbc.sql("SELECT count(*) FROM information_schema.columns WHERE table_schema = :schema "
                                + "AND table_name = 'issues' AND column_name = 'status'")
                        .param("schema", schema)
                        .query(Long.class)
                        .single())
                .isZero();
    }

    @Test
    void theDatabaseKeepsStatusesOfAWorkspaceUniqueAndInUse() {
        oldWorld();
        flyway(null).migrate();
        UUID busyTodo = statusId(busy, "To do");
        insertStatus(empty, "To do");

        assertRejected("INSERT INTO " + schema + ".statuses (id, workspace_id, name, color, category, position, created_at, "
                + "updated_at) VALUES (gen_random_uuid(), '" + busy + "', 'TO DO', 'red', 'todo', 4, now(), now())");
        assertRejected("INSERT INTO " + schema + ".statuses (id, workspace_id, name, color, category, position, created_at, "
                + "updated_at) VALUES (gen_random_uuid(), '" + busy + "', 'Odd', 'magenta', 'todo', 4, now(), now())");
        assertRejected("INSERT INTO " + schema + ".statuses (id, workspace_id, name, color, category, position, created_at, "
                + "updated_at) VALUES (gen_random_uuid(), '" + busy + "', 'Odd', 'red', 'blocked', 4, now(), now())");
        // The status of one workspace cannot be given to an issue of another (its project is its own, so only the
        // status can be what is refused).
        UUID emptyProject = UUID.randomUUID();
        jdbc.sql("INSERT INTO " + schema + ".projects (id, workspace_id, key, name, description, created_by, created_at, "
                        + "updated_at) VALUES (:id, :ws, 'WEB', 'Web', '', gen_random_uuid(), now(), now())")
                .param("id", emptyProject)
                .param("ws", empty)
                .update();
        String issueOf = "INSERT INTO " + schema + ".issues (id, workspace_id, project_id, project_key, number, title, "
                + "description, status_id, priority, creator_type, creator_id, position, created_at, updated_at) VALUES "
                + "(gen_random_uuid(), '" + empty + "', '" + emptyProject + "', 'WEB', 99, 't', '', '%s', 'none', "
                + "'member', gen_random_uuid(), 1, now(), now())";
        assertRejected(issueOf.formatted(busyTodo));
        jdbc.sql(issueOf.formatted(statusId(empty, "To do"))).update();
        // A status that still has issues cannot be deleted behind the application's back.
        assertRejected("DELETE FROM " + schema + ".statuses WHERE id = '" + busyTodo + "'");
        // An attention the application does not know is refused too.
        assertRejected("UPDATE " + schema + ".issues SET attention = 'stuck' WHERE number = 1");
    }

    private UUID statusId(UUID workspace, String name) {
        return jdbc.sql("SELECT id FROM " + schema + ".statuses WHERE workspace_id = :ws AND name = :name")
                .param("ws", workspace)
                .param("name", name)
                .query(UUID.class)
                .single();
    }

    private void insertStatus(UUID workspace, String name) {
        jdbc.sql("INSERT INTO " + schema + ".statuses (id, workspace_id, name, color, category, position, created_at, "
                        + "updated_at) VALUES (gen_random_uuid(), :ws, :name, 'gray', 'todo', 1, now(), now())")
                .param("ws", workspace)
                .param("name", name)
                .update();
    }

    private void assertRejected(String sql) {
        assertThatThrownBy(() -> jdbc.sql(sql).update()).isInstanceOf(DataIntegrityViolationException.class);
    }
}
