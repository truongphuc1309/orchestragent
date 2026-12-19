# Design

## Context

Motivation and scope: `proposal.md`. What shapes the approach:

- The schema `issue` and the area's packages exist only as empty folders. `workspace` is the pattern to follow: value objects
  that check themselves, `XxxFailures`, `IWorkspaceAccess.require` on every call, writes that race as one SQL statement.
- `WorkspaceService.overview` returns a fixed 0 for projects. The new area needs `IWorkspaceAccess`, and areas may not depend
  on each other in a circle (`backend-structure.md`), which no test checks yet.
- `/api/daemon/**` takes only a machine's token and has only GET endpoints for workspaces; `/api/**` takes only the browser
  session. Both stay so.
- In the CLI, `signed_in::get` repeats a call on a temporary failure and is only for requests that change nothing.
- Canvas page 7 draws both pages. It has a "Lead" column that the PRD does not know, and "Violet" for what the PRD calls purple.

## Goals / Non-Goals

**Goals:**

- One set of use cases for the web and the CLI, so that a rule cannot differ between them.
- The shared CLI parts (workspace option, sending a change once) are ready for issues and comments.

**Non-Goals:**

- An events mechanism: `PLAN.md` named `ProjectChanged` and `StatusChanged` here, but nothing would listen until Step 6, which
  adds them together with their listener.
- `projects.next_number` and the `issues` table: Step 5 adds them by its own migration.
- A separate identity for agents: a command acts as the person, and the audit columns name the person.

## Decisions

### D1. A new area `issue`; the workspace area asks through its own interface

`Project`, `Status` and their value objects, enums, policies (`ProjectPolicy`, `StatusPolicy`: roles and limits) and
`IssueFailures` go in `domain/issue/`; `ProjectService` and `StatusService` in `application/issue/`; `IssueContext` creates them.
`issue` depends on `workspace` (membership, role), never the other way. For the overview, `workspace` declares the gateway
`IProjectCounter` (active and archived), which `infrastructure/persistence/issue/db/ProjectCounter` implements.
`LayerRulesTest` gets the missing check that the areas of `domain` and of `application` form no circle.

*Alternative:* the controller adds the project counts to the overview. Rejected: two controllers (web and daemon) would each
have to do it.

### D2. Tables

`issue/V1__projects_and_statuses.sql`, both tables with the four audit columns:

- `projects`: `id`, `workspace_id` (plain UUID), `key` (`^[A-Z]{2,10}$`), `name`, `description` (empty text when none),
  `archived_at` (null = active). Unique `(workspace_id, key)`, archived ones included.
- `statuses`: `id`, `workspace_id`, `name`, `color`, `category` (both `CHECK`ed codes), `position` (whole number inside the
  category). Unique index on `(workspace_id, lower(name))`.

Creating a project is one `INSERT ... ON CONFLICT DO NOTHING`; no row means `project.key_taken`. Editing is one `UPDATE ... WHERE
archived_at IS NULL`, so an edit racing with an archive cannot change an archived project.

### D3. One lock per workspace for every change of statuses

"At most 20", "every category keeps one" and the order are rules about several rows. Every change of statuses therefore first
takes `pg_advisory_xact_lock` on a key derived from the workspace ID, then reads, checks and writes. The unique index stays as
the last guard.

The three starting statuses are created on first use: `list` reads, and only when there are none takes the same lock, reads
again and inserts. So workspaces made before this change need no data migration, and two first requests leave one set. Because
every category keeps one, "none" can only mean "never used".

*Alternatives:* create them with the workspace (existing workspaces would need a migration that reads another area's schema);
lock the status rows (there are none to lock at first use, and an added row is not seen).

### D4. Endpoints

The same shape twice, with separate records: `/api/workspaces/{id}` for the browser, `/api/daemon/workspaces/{id}` for the CLI.

| Method | Path below the workspace | Body, answer |
| --- | --- | --- |
| GET | `/projects` | every project, active first, then by name: `{id, key, name, description, archived, issueCount, createdAt}` |
| POST | `/projects` | `{name, key, description?}` → 201 the project |
| PATCH | `/projects/{key}` | `{name?, description?}` → the project; a missing field stays |
| POST | `/projects/{key}/archive`, `/projects/{key}/restore` | the project; repeating changes nothing |
| GET | `/statuses` | every status in order: `{id, name, color, category, issueCount}` |
| POST | `/statuses` | `{name, color, category}` → 201 the status |
| PATCH | `/statuses/{statusId}` | `{name?, color?, category?}` → the status |
| POST | `/statuses/{statusId}/move` | `{direction: "up" or "down"}` → every status in order |
| DELETE | `/statuses/{statusId}` | 204 |

- A project is addressed by its key, which never changes; a status by its ID, since its name does. The CLI finds the ID by name
  in the list. There is no endpoint for one project: the list is already loaded where one is shown.
- `issueCount` is 0 until Step 5, like the counts of the overview, so the contract does not change then.
- Codes: `project.not_found`, `.forbidden`, `.key_taken`, `.archived`, `.invalid_key|name|description`; `status.not_found`,
  `.forbidden`, `.name_taken`, `.limit_reached`, `.last_in_category`, `.invalid_name|color|category|direction`. Outsiders get
  `workspace.not_found` before any of them.
- Colours and categories travel as lower-case codes (`purple`, `in_progress`).

*Alternative:* let `/api/**` accept the machine's token. Rejected again as in the change `cli-workspace-view`: it would also open
roles, invitations and approving another machine.

### D5. What a machine's sign-in can now do

Any program that can read the stored sign-in can now change projects and statuses, if the person is an owner or admin of the
workspace. Accepted because agents need it, and limited: no endpoint for members, roles, invitations, the workspace itself or
machines. The role is read on every call, so lowering a role or disconnecting the machine works at once. Of these changes only
deleting a status cannot be undone.

### D6. CLI

- `commands/project/` and `commands/status/`, one file per subcommand. The workspace option is one clap `Args` struct with
  `env = "ORCHESTRAGENT_WORKSPACE"`, required and not empty, flattened into each subcommand. (clap does not allow an option to be
  both required and global.) `workspace view <KEY>` and `members <KEY>` keep their argument: there the workspace is the object.
- `edit` needs at least one field (clap argument group). Colours, categories and directions are `ValueEnum`s, so `--help` lists
  them for agents and a wrong one exits with 2. In `oa_protocol` they stay text, so a new colour on the server does not break
  `status list` of an old CLI.
- `signed_in::send` next to `get`: one `Session::call`, which may still renew the token after a 401, because the server refused that
  request before doing anything. On `SessionError::Unavailable` it adds that the change may have been applied and the command to
  check with. `status move` is why a change is never repeated: twice up is two places.
- `delete --json` prints the status that was deleted.

*Alternative:* `workspace use` with a stored default. Rejected by the human (2026-12-19): agents in several terminals share the
stored value and would write into the wrong workspace.

### D7. Web app

- `features/project` and `features/status`, each with schemas, API, hooks and `permissions.ts` (a copy of the backend policy, with the
  same truth table in its test). Query keys `['workspaces', id, 'projects']` and `[..., 'statuses']`; a change refreshes them, and a
  project change also the overview.
- `WorkspaceLayout` reads the projects for the sidebar; if they cannot be loaded, the list is left out and the frame still works.
  Whether it is folded is kept in the browser like the collapsed sidebar.
- Routes `projects`, `projects/:projectKey`, `settings/statuses`.
- The look follows canvas page 7, without "Lead". The page shows "Purple", the word of the PRD. The nine colours map to the tones of
  `shared/constants/tones.ts`; purple shares the tone of agents, as the PRD and the canvas have it.
- The delete dialog asks for confirmation only; "Move its issues to" comes with issues.

## Risks / Trade-offs

- [An agent of an admin archives or deletes the wrong thing] → names and keys instead of IDs, the workspace always named, the result
  printed; archiving can be undone.
- [A GET that writes (starting statuses)] → only once per workspace, behind the lock, and only after the membership check.
- [Project list without pages] → a workspace has tens of projects, not thousands; add paging if that changes.
- [Another open page shows old data until it loads again] → known until Step 6; the query library refetches when the window gets
  the focus back.
- [`orchestragent status` read as "state of the daemon"] → its help text says "statuses of issues" and names `daemon status` once that
  exists.

## Migration Plan

The migration only adds two tables in an empty schema. Going back means deploying the previous version; the tables can stay. The
server must be updated before the CLI: an old server answers the new commands with 404.
