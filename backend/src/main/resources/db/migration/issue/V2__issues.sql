-- Issues and their activity (OpenSpec change issues, design D1). User IDs are IDs of identity.users: plain UUIDs, no foreign
-- key across schemas.

-- The number the next issue of the project gets. It only grows, so the number of a deleted issue is never used again.
ALTER TABLE projects
    ADD COLUMN next_issue_number INTEGER NOT NULL DEFAULT 1 CHECK (next_issue_number >= 1);

ALTER TABLE statuses
    ADD CONSTRAINT statuses_workspace_id_unique UNIQUE (workspace_id, id);

-- The key (WEB-12) never changes. The foreign key on the status does not cascade: a status that has issues cannot be
-- deleted behind the application's back, and an issue cannot have a status of another workspace.
CREATE TABLE issues
(
    id               UUID PRIMARY KEY,
    workspace_id     UUID        NOT NULL,
    project_id       UUID        NOT NULL REFERENCES projects (id),
    key              TEXT        NOT NULL CHECK (key ~ '^[A-Z]{2,10}-[1-9][0-9]*$'),
    title            TEXT        NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    description      TEXT        NOT NULL CHECK (length(description) <= 20000),
    status_id        UUID        NOT NULL,
    priority         TEXT        NOT NULL CHECK (priority IN ('urgent', 'high', 'medium', 'low', 'none')),
    assignee_user_id UUID,
    creator_user_id  UUID        NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL,
    created_by       TEXT        NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL,
    updated_by       TEXT        NOT NULL,
    CONSTRAINT issues_key_unique UNIQUE (workspace_id, key),
    CONSTRAINT issues_status_fk FOREIGN KEY (workspace_id, status_id) REFERENCES statuses (workspace_id, id)
);

CREATE INDEX issues_by_workspace ON issues (workspace_id, updated_at DESC);
CREATE INDEX issues_by_project ON issues (project_id, updated_at DESC);
CREATE INDEX issues_by_status ON issues (status_id);

-- Changes of status and assignee. The names of statuses are kept as they were then; nobody is a null assignee.
CREATE TABLE issue_events
(
    id            UUID PRIMARY KEY,
    issue_id      UUID        NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    kind          TEXT        NOT NULL CHECK (kind IN ('status', 'assignee')),
    actor_user_id UUID        NOT NULL,
    source        TEXT        NOT NULL CHECK (source IN ('web', 'cli')),
    status_from   TEXT,
    status_to     TEXT,
    assignee_from UUID,
    assignee_to   UUID,
    created_at    TIMESTAMPTZ NOT NULL,
    created_by    TEXT        NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL,
    updated_by    TEXT        NOT NULL,
    CONSTRAINT issue_events_kind_columns CHECK (
        (kind = 'status' AND status_from IS NOT NULL AND status_to IS NOT NULL
            AND assignee_from IS NULL AND assignee_to IS NULL)
        OR (kind = 'assignee' AND status_from IS NULL AND status_to IS NULL
            AND assignee_from IS DISTINCT FROM assignee_to))
);

CREATE INDEX issue_events_by_issue ON issue_events (issue_id, created_at);
