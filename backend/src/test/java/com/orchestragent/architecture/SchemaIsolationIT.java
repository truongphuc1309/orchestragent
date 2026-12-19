package com.orchestragent.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.support.IntegrationTest;
import java.util.List;
import org.junit.jupiter.api.Test;

/** No foreign key crosses a schema: each business area keeps its own data. */
class SchemaIsolationIT extends IntegrationTest {

    @Test
    void noForeignKeyCrossesASchema() {
        List<String> crossing = jdbc.sql("""
                select c.conname from pg_constraint c
                join pg_class src on src.oid = c.conrelid join pg_namespace sn on sn.oid = src.relnamespace
                join pg_class dst on dst.oid = c.confrelid join pg_namespace dn on dn.oid = dst.relnamespace
                where c.contype = 'f' and sn.nspname <> dn.nspname""").query(String.class).list();
        assertThat(crossing).isEmpty();
    }

    @Test
    void identityHoldsUsersAndMachinesOnly() {
        List<String> tables = jdbc.sql("""
                select table_name from information_schema.tables where table_schema = 'identity'
                and table_name <> 'flyway_schema_history' order by table_name""").query(String.class).list();
        assertThat(tables).containsExactly("machines", "users");
    }

    @Test
    void workspaceHoldsWorkspacesMembersAndInvitations() {
        List<String> tables = jdbc.sql("""
                select table_name from information_schema.tables where table_schema = 'workspace'
                and table_name <> 'flyway_schema_history' order by table_name""").query(String.class).list();
        assertThat(tables).containsExactly("invitations", "members", "workspaces");
    }

    @Test
    void issueHoldsProjectsStatusesAndIssues() {
        List<String> tables = jdbc.sql("""
                select table_name from information_schema.tables where table_schema = 'issue'
                and table_name <> 'flyway_schema_history' order by table_name""").query(String.class).list();
        assertThat(tables).containsExactly("issue_events", "issues", "projects", "statuses");
    }
}
