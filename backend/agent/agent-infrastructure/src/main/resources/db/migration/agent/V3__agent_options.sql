-- What an agent asks its AI tool for: effort and permission mode (null: the tool's / the computer's own default),
-- and a picture. The picture itself is in object storage; the row keeps its ID (a new one for every upload) and its
-- format, and only the application's avatar statement writes these two columns.
ALTER TABLE agents
    ADD COLUMN effort          TEXT CHECK (effort IN ('low', 'medium', 'high', 'xhigh', 'max')),
    ADD COLUMN permission_mode TEXT CHECK (permission_mode IN ('plan', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions')),
    ADD COLUMN avatar_id       UUID,
    ADD COLUMN avatar_type     TEXT,
    ADD CONSTRAINT agents_avatar_complete CHECK ((avatar_id IS NULL) = (avatar_type IS NULL)),
    ADD CONSTRAINT agents_avatar_type CHECK (avatar_type IN ('PNG', 'JPEG', 'WEBP'));

-- A skill is the text of a SKILL.md. Its name becomes a folder name on the computer that runs the agent, so the
-- database holds it to the same strict shape as the application: lower-case words joined by single hyphens.
CREATE TABLE skills (
    id           UUID                     NOT NULL PRIMARY KEY,
    -- Plain UUID of a row in another schema (workspace): no foreign key across schemas.
    workspace_id UUID                     NOT NULL,
    agent_id     UUID                     NOT NULL REFERENCES agents (id),
    name         TEXT                     NOT NULL CHECK (name ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(name) <= 64),
    description  TEXT                     NOT NULL,
    content      TEXT                     NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT skills_agent_name_key UNIQUE (agent_id, name)
);

CREATE INDEX skills_workspace_idx ON skills (workspace_id);
