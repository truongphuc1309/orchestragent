-- Workspaces, their members and the email invitations to join them (OpenSpec change workspaces-and-shell, design D1).
-- user_id, invited_by and accepted_by are IDs of identity.users: plain UUIDs, no foreign key across schemas.

-- The key is the workspace's address (/w/acme): kept in upper case, so the unique constraint ignores case.
CREATE TABLE workspaces
(
    id          UUID PRIMARY KEY,
    key         TEXT        NOT NULL CHECK (key ~ '^[A-Z]{2,10}$'),
    name        TEXT        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    avatar_id   UUID,
    avatar_type TEXT CHECK (avatar_type IN ('image/png', 'image/jpeg', 'image/webp')),
    created_at  TIMESTAMPTZ NOT NULL,
    created_by  TEXT        NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL,
    updated_by  TEXT        NOT NULL,
    CONSTRAINT workspaces_key_unique UNIQUE (key),
    CONSTRAINT workspaces_avatar_complete CHECK ((avatar_id IS NULL) = (avatar_type IS NULL))
);

-- last_opened_at decides where a person lands after signing in.
CREATE TABLE members
(
    workspace_id   UUID        NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    user_id        UUID        NOT NULL,
    role           TEXT        NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
    joined_at      TIMESTAMPTZ NOT NULL,
    last_opened_at TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL,
    created_by     TEXT        NOT NULL,
    updated_at     TIMESTAMPTZ NOT NULL,
    updated_by     TEXT        NOT NULL,
    PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX members_user ON members (user_id);

-- "Expired" is not a state: a pending invitation whose expires_at has passed. One pending invitation per address and
-- workspace, also when two people invite the same address at once.
CREATE TABLE invitations
(
    id           UUID PRIMARY KEY,
    workspace_id UUID        NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    email        TEXT        NOT NULL CHECK (length(email) BETWEEN 3 AND 320 AND email = lower(email)),
    role         TEXT        NOT NULL CHECK (role IN ('admin', 'member')),
    invited_by   UUID        NOT NULL,
    sent_at      TIMESTAMPTZ NOT NULL,
    expires_at   TIMESTAMPTZ NOT NULL,
    state        TEXT        NOT NULL CHECK (state IN ('pending', 'accepted', 'revoked')),
    accepted_by  UUID,
    accepted_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL,
    created_by   TEXT        NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL,
    updated_by   TEXT        NOT NULL,
    CONSTRAINT invitations_accepted_complete CHECK ((state = 'accepted') = (accepted_by IS NOT NULL AND accepted_at IS NOT NULL))
);

CREATE UNIQUE INDEX invitations_one_pending ON invitations (workspace_id, email) WHERE state = 'pending';
CREATE INDEX invitations_email ON invitations (email) WHERE state = 'pending';
