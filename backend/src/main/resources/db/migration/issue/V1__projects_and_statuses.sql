-- Projects and statuses of a workspace (OpenSpec change projects-and-statuses, design D2).
-- workspace_id is an ID of workspace.workspaces: a plain UUID, no foreign key across schemas.

-- The key never changes and stays taken while the project is archived. archived_at null = active.
CREATE TABLE projects
(
    id           UUID PRIMARY KEY,
    workspace_id UUID        NOT NULL,
    key          TEXT        NOT NULL CHECK (key ~ '^[A-Z]{2,10}$'),
    name         TEXT        NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    description  TEXT        NOT NULL CHECK (length(description) <= 2000),
    archived_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL,
    created_by   TEXT        NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL,
    updated_by   TEXT        NOT NULL,
    CONSTRAINT projects_key_unique UNIQUE (workspace_id, key)
);

-- position orders the statuses of one category. The rules about several rows (at most 20, one per category, the order)
-- are kept by the application under a lock per workspace (design D3).
CREATE TABLE statuses
(
    id           UUID PRIMARY KEY,
    workspace_id UUID        NOT NULL,
    name         TEXT        NOT NULL CHECK (length(name) BETWEEN 1 AND 30),
    color        TEXT        NOT NULL CHECK (color IN ('grey', 'blue', 'green', 'yellow', 'red', 'purple', 'orange', 'teal',
                                                       'pink')),
    category     TEXT        NOT NULL CHECK (category IN ('todo', 'in_progress', 'done')),
    position     INTEGER     NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    created_by   TEXT        NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL,
    updated_by   TEXT        NOT NULL
);

CREATE UNIQUE INDEX statuses_name_unique ON statuses (workspace_id, lower(name));
