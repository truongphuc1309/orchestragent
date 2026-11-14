-- Agents can be mentioned in a comment (by a person or by another agent) and then get a task even when the issue is
-- not assigned to them.

-- A new reason for a task.
ALTER TABLE agent_tasks DROP CONSTRAINT agent_tasks_trigger_check;
ALTER TABLE agent_tasks
    ADD CONSTRAINT agent_tasks_trigger_check
        CHECK (trigger IN ('assigned', 'comment', 'changes_requested', 'retry', 'mention'));

-- Agent-to-agent hops from the person who started the chain. A person's comment makes depth 0; an agent mentioning
-- another agent makes the next task one deeper. The application stops the chain at a fixed depth.
ALTER TABLE agent_tasks
    ADD COLUMN chain_depth INTEGER NOT NULL DEFAULT 0 CHECK (chain_depth >= 0);

-- One comment can now mention several agents, so an event makes one task per agent instead of one in all.
ALTER TABLE agent_tasks DROP CONSTRAINT agent_tasks_source_event_id_key;
ALTER TABLE agent_tasks
    ADD CONSTRAINT agent_tasks_source_event_agent_key UNIQUE (source_event_id, agent_id);

-- An issue still has at most one waiting task per agent (a comment that arrives while one waits is read by it), but
-- several agents may wait on the same issue. They run one after another: the claim never hands out two tasks of
-- the same issue at once.
DROP INDEX agent_tasks_one_queued_per_issue_uidx;
CREATE UNIQUE INDEX agent_tasks_one_queued_per_issue_agent_uidx ON agent_tasks (issue_id, agent_id) WHERE status = 'queued';
