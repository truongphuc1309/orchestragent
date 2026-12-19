-- Every table says when and by whom a row was created and last changed. The "by" columns hold a user ID, or 'system'
-- when no person acted. No default on purpose: a statement that forgets them fails.
ALTER TABLE users
    ADD COLUMN created_by TEXT NOT NULL DEFAULT 'system',
    ADD COLUMN updated_by TEXT NOT NULL DEFAULT 'system';
ALTER TABLE users
    ALTER COLUMN created_by DROP DEFAULT,
    ALTER COLUMN updated_by DROP DEFAULT;

-- Rows from before: a machine was connected by its owner; its last change was an automatic renewal of its tokens.
ALTER TABLE machines
    ADD COLUMN created_at TIMESTAMPTZ,
    ADD COLUMN created_by TEXT,
    ADD COLUMN updated_at TIMESTAMPTZ,
    ADD COLUMN updated_by TEXT;
UPDATE machines
SET created_at = connected_at, created_by = user_id::text, updated_at = last_seen_at, updated_by = 'system';
ALTER TABLE machines
    ALTER COLUMN created_at SET NOT NULL,
    ALTER COLUMN created_by SET NOT NULL,
    ALTER COLUMN updated_at SET NOT NULL,
    ALTER COLUMN updated_by SET NOT NULL;
