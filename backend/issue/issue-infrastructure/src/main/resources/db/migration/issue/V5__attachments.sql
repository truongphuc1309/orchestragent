-- Files on issues and comments. The bytes live in object storage (key issue/attachments/{issue_id}/{id}); the name is
-- only a label and is never used as a path. No content type is stored: files are only ever served as downloads.
--
--   comment_id NULL, staged false : a file of the issue itself
--   comment_id set,  staged false : a file carried by a comment
--   staged true                   : uploaded, waiting for the comment (a person's) or for the result comment of the
--                                   agent task named by task_id; deleted after 24 hours when nobody takes it
CREATE TABLE attachments (
    id            UUID                     NOT NULL PRIMARY KEY,
    workspace_id  UUID                     NOT NULL,
    issue_id      UUID                     NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    comment_id    UUID                     REFERENCES comments (id) ON DELETE CASCADE,
    uploader_type TEXT                     NOT NULL CHECK (uploader_type IN ('member', 'agent')),
    uploader_id   UUID                     NOT NULL,
    -- A plain UUID of a task in the agent schema: no foreign keys across schemas.
    task_id       UUID,
    file_name     TEXT                     NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
    size_bytes    BIGINT                   NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
    staged        BOOLEAN                  NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL,
    CHECK (NOT staged OR comment_id IS NULL),
    CHECK (task_id IS NULL OR uploader_type = 'agent')
);

CREATE INDEX attachments_issue_idx ON attachments (issue_id, created_at);
CREATE INDEX attachments_staged_task_idx ON attachments (task_id) WHERE staged AND task_id IS NOT NULL;
CREATE INDEX attachments_staged_age_idx ON attachments (created_at) WHERE staged;
