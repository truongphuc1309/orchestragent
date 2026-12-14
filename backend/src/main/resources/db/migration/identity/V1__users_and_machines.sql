-- Accounts are keyed by the Google subject; the email is refreshed at each sign-in and is not unique.
CREATE TABLE users
(
    id             UUID PRIMARY KEY,
    google_subject TEXT        NOT NULL UNIQUE CHECK (length(google_subject) BETWEEN 1 AND 255),
    email          TEXT        NOT NULL CHECK (length(email) BETWEEN 3 AND 320),
    display_name   TEXT        NOT NULL CHECK (length(display_name) <= 100),
    created_at     TIMESTAMPTZ NOT NULL,
    updated_at     TIMESTAMPTZ NOT NULL
);

-- Computers connected with orchestragent login. No secret here: fid is the family of the computer's current
-- tokens, so a refresh of a disconnected or replaced computer is refused even when Redis forgot its revocations.
CREATE TABLE machines
(
    id           UUID PRIMARY KEY,
    user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    machine_id   UUID        NOT NULL,
    hostname     TEXT        NOT NULL CHECK (length(hostname) <= 255),
    os           TEXT        NOT NULL CHECK (length(os) <= 255),
    cli_version  TEXT        NOT NULL CHECK (length(cli_version) <= 255),
    fid          UUID        NOT NULL UNIQUE,
    connected_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ NOT NULL,
    UNIQUE (user_id, machine_id)
);
