# Proposal

## Why

The CLI can only connect, disconnect and describe the machine (`login`, `logout`, `whoami`). An agent that a person runs
in their terminal therefore cannot find out which workspaces exist or what is in them, although the web app shows it.
Actions of the web app are to get commands so that agents can work with the app more easily; for workspaces the human
decided (2026-12-19) that the CLI **only views** them.

## What Changes

- New command `orchestragent workspace list`: the workspaces the signed-in person belongs to, with key, name and role.
- New command `orchestragent workspace view <KEY>`: what Settings > Information shows of one workspace (name, key, role,
  creation date, owners, and the counts of members, pending invitations, projects, open issues, agents, machines).
- New command `orchestragent workspace members <KEY>` (asked by the human on 2026-12-19, after the first two): what
  Settings > Members shows every member of the workspace, that is name, email address, role and joining date.
- All take `--json`, print only JSON to standard output then, and never ask a question, so an agent can call them.
- Three new read-only endpoints of the daemon API give the CLI this data. The same membership rule as on the web applies.
- Nothing else of a workspace gets a command: creating, editing, leaving, changing members and roles, and invitations
  stay in the web app only.

Out of scope:

- Agents that the daemon runs in the sandbox. They never see the machine's credentials, so these commands do not work
  there; giving a run its own identity is for the steps that build tasks and the sandbox (`PLAN.md` Steps 7 to 10).
- Commands of other areas (projects, issues, comments): each change that builds an area decides its commands.
- Pending invitations: `view` shows only their number.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workspaces`: new requirements for listing and viewing workspaces and listing their members from the CLI, read only.

## Impact

- **Daemon API (needs human review):** `GET /api/daemon/workspaces`, `GET /api/daemon/workspaces/{id}/overview` and
  `GET /api/daemon/workspaces/{id}/members` in `contracts/daemon-api.yaml`, with fixtures, the Java controller and records, and the types of `oa_protocol`.
- **Authentication:** not changed. The machine's credentials still open only the daemon API, never the web API.
- **CLI:** new folder `commands/workspace/`; the sign-in and retry handling of `whoami` becomes shared code.
- **Backend use cases, database, frontend:** not changed.
- **Documents:** `docs/PRD.md`, `docs/TECHNICAL-DESIGN.md`, `README.md`, `.claude/rules/cli-structure.md`, `PLAN.md`,
  `CLAUDE.md`.
