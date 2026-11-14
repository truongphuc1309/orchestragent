-- Statuses belong to a workspace: people name them, colour them and order them. Each has a category (todo,
-- in_progress, done) that the workflow rules look at (an agent starting work, a review being approved), so the
-- names are free. Names are unique in a workspace ignoring case.
CREATE TABLE statuses (
    id           UUID                     NOT NULL PRIMARY KEY,
    -- Plain UUID of a row in another schema (workspace): no foreign key across schemas.
    workspace_id UUID                     NOT NULL,
    name         TEXT                     NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
    color        TEXT                     NOT NULL
        CHECK (color IN ('gray', 'blue', 'green', 'yellow', 'orange', 'red', 'purple', 'teal', 'pink')),
    category     TEXT                     NOT NULL CHECK (category IN ('todo', 'in_progress', 'done')),
    position     INTEGER                  NOT NULL CHECK (position >= 1),
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    -- Target of the issues foreign key below: an issue's status is in the issue's workspace.
    CONSTRAINT statuses_workspace_id_key UNIQUE (workspace_id, id)
);

CREATE UNIQUE INDEX statuses_workspace_name_idx ON statuses (workspace_id, lower(name));

-- Workspaces that already have issues get the three starting statuses now, so their issues can point at them.
-- Other workspaces get theirs the first time the application needs them.
INSERT INTO statuses (id, workspace_id, name, color, category, position, created_at, updated_at)
SELECT gen_random_uuid(), workspaces.workspace_id, defaults.name, defaults.color, defaults.category, defaults.position, now(), now()
FROM (SELECT DISTINCT workspace_id FROM issues) workspaces
CROSS JOIN (VALUES ('To do', 'gray', 'todo', 1),
                   ('In Progress', 'blue', 'in_progress', 2),
                   ('Done', 'green', 'done', 3)) AS defaults (name, color, category, position);

-- Why an issue needs a person, apart from its status: an agent finished and awaits review, or its run failed.
ALTER TABLE issues
    ADD COLUMN status_id UUID,
    ADD COLUMN attention TEXT CHECK (attention IN ('review', 'failed'));

-- The seven old statuses fold into the three: backlog and todo become To do; in progress, in review and blocked
-- become In Progress; done and cancelled become Done. In review and blocked keep their meaning as attention.
-- Cards of columns that merge keep their order: each old column is placed below the previous one (100 million
-- apart, far more than a column can hold), so backlog sits above todo, and in progress above in review above blocked.
UPDATE issues
SET status_id = statuses.id,
    attention = CASE issues.status WHEN 'in_review' THEN 'review' WHEN 'blocked' THEN 'failed' END,
    position = issues.position + 100000000.0 * CASE issues.status
                                                   WHEN 'todo' THEN 1
                                                   WHEN 'in_review' THEN 1
                                                   WHEN 'blocked' THEN 2
                                                   WHEN 'cancelled' THEN 1
                                                   ELSE 0
                                               END
FROM statuses
WHERE statuses.workspace_id = issues.workspace_id
  AND statuses.category = CASE issues.status
                              WHEN 'backlog' THEN 'todo'
                              WHEN 'todo' THEN 'todo'
                              WHEN 'done' THEN 'done'
                              WHEN 'cancelled' THEN 'done'
                              ELSE 'in_progress'
                          END;

DROP INDEX issues_board_idx;

ALTER TABLE issues
    ALTER COLUMN status_id SET NOT NULL,
    -- Restrict (the default): a status with issues cannot be deleted, the application moves them first.
    ADD CONSTRAINT issues_status_fk FOREIGN KEY (workspace_id, status_id) REFERENCES statuses (workspace_id, id),
    DROP COLUMN status;

CREATE INDEX issues_board_idx ON issues (workspace_id, status_id, position);
