# Proposal

## Why

Issues need a project to belong to and statuses to move through, and neither exists yet: the sidebar shows Projects and
Statuses disabled. Agents that people run on their machines should be able to do this work too, so the human decided
(2026-12-19) that each action also gets a command, not only the viewing ones as for workspaces.

## What Changes

- Projects: create (name, fixed key, description), edit, archive and restore. Only admins and owners change them, every
  member sees them.
- Statuses of a workspace: three to start with, then create, edit, move up and down, delete. Only admins and owners change
  them, every member sees them.
- Web app: Projects page, a page for each project (name, key, description; its issues come with Step 5), the projects in the
  sidebar, Settings > Statuses.
- New commands `orchestragent project list | view | create | edit | archive | restore` and
  `orchestragent status list | create | edit | move | delete`, all with `--json`. They act as the person who connected the
  machine, with that person's role.
- These commands take the workspace from `--workspace <KEY>` or `ORCHESTRAGENT_WORKSPACE`; nothing is remembered between
  commands. Later areas (issues, comments) reuse this.
- The name `orchestragent status` now means the statuses of issues. The command planned for Step 8 that shows the daemon's
  state becomes `orchestragent daemon status` (it is not built, so nothing breaks).
- Settings > Information and `workspace view` count the projects.

Out of scope:

- Issues, so issue counts show 0, and choosing where the issues of a deleted status go (both Step 5).
- Telling open pages about a change at once (Step 6).
- Deleting a project, changing its key, a project lead (on the canvas, not in the PRD), roles or statuses per project.
- Agents that the daemon runs in the sandbox: they have no sign-in, so the commands do not work there (Steps 7 to 10).

## Capabilities

### New Capabilities

- `projects`: projects of a workspace, their fixed keys, archiving, who may change them, in the web app and the CLI.
- `statuses`: statuses of a workspace, their categories, order and limits, who may change them, in the web app and the CLI.

### Modified Capabilities

- `app-shell`: the sidebar lists the active projects under Projects.
- `workspaces`: the Information page counts active and archived projects.

## Impact

- **Daemon API (needs human review):** first endpoints that let a machine's sign-in change data of a workspace. The
  sign-in itself and the separation from the web API do not change.
- **Database:** first migration of the schema `issue` (`projects`, `statuses`).
- **Backend:** new area `issue` in the four layers; the workspace overview asks it for the project counts.
- **CLI:** folders `commands/project/` and `commands/status/`, a shared workspace option and a way to send a change once.
- **Frontend:** features `project` and `status`, three pages, sidebar and settings navigation.
- **Documents:** `docs/PRD.md`, `docs/UI-SPEC.md`, `docs/TECHNICAL-DESIGN.md`, `README.md`, `.env.example`,
  `.claude/rules/cli-structure.md`, `PLAN.md`, `CLAUDE.md`.
