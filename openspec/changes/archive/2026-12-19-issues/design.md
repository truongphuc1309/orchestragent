# Design

## Context

Motivation and scope: `proposal.md`. What shapes the approach:

- The area `issue` has projects and statuses. Statuses are changed under an advisory lock per workspace and their starting set is
  created on first use, inside `StatusService`.
- `ProjectResponse` and `StatusResponse` (web and daemon) already carry `issueCount`, fixed at 0.
- `/w/:key/issues` is the landing address in five places of the frontend and in E2E. `TopBar` takes its breadcrumb as plain texts.
- Two later changes build on this one: `issue-commands` calls the same use cases from the daemon API, `issue-board` adds an order.

## Goals / Non-Goals

**Goals:**

- Use cases that the CLI can call later without a change.
- Tables that the board, agents as assignees and attention flags extend by adding columns, not by rewriting them.

**Non-Goals:**

- `position` (change `issue-board`, which fills it for existing issues), `attention` and an agent assignee (Steps 7 and 8). Columns that
  nothing reads would only be guesses.
- Integration events: nothing listens until Step 6, which adds them with their listener.

## Decisions

### D1. Tables

`issue/V2__issues.sql`, with the four audit columns on both new tables:

- `projects` gets `next_issue_number INTEGER NOT NULL DEFAULT 1`. It is not mapped in `ProjectEntity`.
- `statuses` gets `UNIQUE (workspace_id, id)`, needed by the foreign key below.
- `issues`: `id`, `workspace_id`, `project_id` (FK `projects`), `key` (`WEB-12`, unique per workspace), `title` (1 to 200), `description` (up
  to 20,000, empty text when none), `status_id` (FK `(workspace_id, status_id)` to `statuses`, no cascade), `priority` (checked code),
  `assignee_user_id` (null = nobody), `creator_user_id`. Indexes on `(workspace_id, updated_at)`, `(project_id, updated_at)`, `status_id`.
- `issue_events`: `id`, `issue_id` (FK, `ON DELETE CASCADE`), `kind` (`status` or `assignee`), `actor_user_id`, `source` (`web` or `cli`),
  `status_from`, `status_to` (names as text), `assignee_from`, `assignee_to` (user IDs), and a `CHECK` that only the columns of its kind are
  filled.

The key is stored because it never changes and is how issues are found. `source` is always `web` here; the next change writes `cli`.
It is in the table from the start because rows without it could not be told apart later.

*Alternative:* one `assignee_type` + `assignee_id` pair now. Rejected: there is no agent to point at; Step 7 adds its own column. The
API does carry a type (D4), so clients do not change then.

### D2. Creating an issue

One transaction: `UPDATE projects SET next_issue_number = next_issue_number + 1 WHERE ... AND archived_at IS NULL RETURNING` gives the
number, refuses an archived project and makes two creations wait for each other; then the issue is inserted. Numbers of deleted
issues are never given again because the counter only grows.

Without a status the first one of To do is used. The part of `StatusService` that creates the starting set moves to a package-private
helper that both services use.

### D3. Changing and deleting

- An edit locks the project row (`FOR SHARE`, so that it cannot be archived meanwhile), then the issue row (`FOR UPDATE`), compares, writes
  only the given fields, and adds an event for a changed status or assignee. Two edits of different fields therefore both stay; of
  the same field the later one wins.
- The assignee is checked against `IMemberService.list` only when it changes, so an issue of a person who left can still be edited.
- `IssuePolicy.canDelete(role, isCreator)` is the rule for deleting; the frontend has a copy with the same truth table.
- `source` is a parameter of the use cases, given by the controller.

Deleting a status: under the existing lock, first `SELECT ... FOR UPDATE` on the status row, then count its issues. With issues and no
target: `status.in_use`. With a target: one statement moves the issues and writes an event for each issue it moved, then the delete. An issue created in
that status at the same moment waits for the row lock (its foreign key needs it) and then fails on the foreign key, which
becomes `status.not_found`.

### D4. Web endpoints

Below `/api/workspaces/{id}`:

| Method | Path | Body, answer |
| --- | --- | --- |
| GET | `/issues` | filters `mine=true`, `project=WEB`, `status`, `assignee` (user ID or `none`), `priority`; all but `mine` may repeat → `{issues: [...], more: boolean}`, newest update first, at most 500, without descriptions |
| POST | `/issues` | `{project, title, description?, statusId?, priority?, assigneeId?}` → 201 the issue |
| GET | `/issues/{key}` | the issue with its description and `events` |
| PATCH | `/issues/{key}` | `{title?, description?, statusId?, priority?, assigneeId?}` → the issue; a missing field stays, `assigneeId: null` unassigns |
| DELETE | `/issues/{key}` | 204 |
| DELETE | `/statuses/{statusId}?moveIssuesTo={statusId}` | 204 |

- An issue: `{id, key, title, project: {key, name, archived}, status: {id, name, color, category}, priority, assignee, creator, createdAt, updatedAt}`.
  People are `{type: "person", id, name, avatarUrl}`, looked up with `IUserService.findAll`, so people who left still have a name.
- Issues of archived projects are in the answer only when `project` names that project. A named project that does not exist is `project.not_found`.
- The server reads 501 rows to know whether there are more.
- Codes: `issue.not_found`, `.forbidden`, `.invalid_title|description|priority`, `project.archived`, `project.not_found`, `status.not_found`,
  `status.in_use`, `member.not_found` (the existing code of the workspace area). Outsiders get `workspace.not_found` before any of them.

Missing and `null` must stay different for `assigneeId`. The request keeps it as raw JSON (`JsonNode`): with an `Optional` in the record,
Jackson makes both empty and every edit would unassign the issue (found by the API test of the three cases).

*Alternative:* load everything and filter in the browser, as a small app could. Rejected: Done issues pile up forever, and the
CLI needs the filters on the server anyway.

### D5. Daemon API

No new endpoint. `issueCount` comes from a count per project and per status (archived projects included, since deleting a status moves
their issues too). The daemon's status deletion passes no target, so it can answer `409 status.in_use`, which the contract and a
fixture get. The existing CLI already prints the server's message for codes it does not know.

### D6. Web app

- Addresses: `my-issues`, `issues`, `issues/:issueKey` (any case, shown in capitals), `projects/:projectKey`. Every link to the landing page
  uses one helper in `features/workspace`, so that the address is in one place.
- `features/issue`: `schemas`, `api`, `hooks`, `permissions`, `filters` (pure: parse the stored value, drop statuses, projects and people that no
  longer exist, build the query), components `IssuesView` (filters, table, states), `IssueTable`, `IssueFilters`, field controls shared by
  row, panel and dialog, `CreateIssueDialog`, `IssueDetail`, `IssueActivity`. `IssuesView` takes a scope (mine, all, one project); `issue-board`
  adds the Board switch there.
- Filters are kept in `localStorage` under person, workspace and page. Unreadable storage means no filters.
- Query keys `['workspaces', id, 'issues', 'list', scope, filters]` and `[..., 'issues', 'detail', key]`. A change refreshes `issues`, `projects` and
  `statuses` (their counts). Values change only when the server has answered; there are no optimistic updates to undo.
- `WorkspaceLayout` owns the create dialog: the top bar button, the buttons of the pages (through a small context of the feature) and the
  key C open the same one. C is ignored with Ctrl, Cmd or Alt, in a field or editable text, and while a dialog or menu is open.
- A creation without an answer is not sent again by itself.
- The assignee control lists members, with "Assign to me" and "Unassigned". The search box and the groups People and Agents of UI-SPEC 6.6
  come with agents (Step 7).
- `TopBar` crumbs may carry an address, for "All issues / WEB / WEB-12".
- Found while building: `issuesQueryKey` lives in `features/workspace`, because projects and statuses must refresh issues too and may not
  import `features/issue`. With several projects the create dialog preselects none (outside a project page): an issue cannot move. The
  workspace overview's open issues are counted for real (not done, in active projects), also in the daemon's overview.

### D7. Formatted text

`shared/components/Markdown` with `react-markdown`, `remark-gfm` and `remark-breaks`; `MarkdownEditor` around the existing `Textarea`, its edits as
pure functions in `shared/lib/markdownFormat.ts`. The safety rules come from v1 and each has a test: no `rehype-raw`, never our own
`urlTransform`, links `target="_blank" rel="noopener noreferrer"`, images as links, headings one level lower.

*Alternative:* an editor that shows the result while typing (Tiptap, MDXEditor). Rejected as in v1: several hundred kB, hard to test,
and agents read and write Markdown text anyway.

## Risks / Trade-offs

- [Two people edit one description; the later save wins without a warning] → only sent fields are written, so nothing else is lost; live
  updates (Step 6) show the other change sooner.
- [`updated_at` is the order of the lists, and every write must set it] → right for all changes here, also for issues moved with their
  status. `issue-board` must decide what a change of order alone does to it.
- [500 rows with five controls each] → the controls open their menus only on demand; measured with 500 generated issues (task 5.4).
- [A list is up to date only when it is loaded] → known until Step 6, as for projects and statuses.
- [Old links to `/issues` open All issues] → the page is still right, only wider.
- [`react-markdown` makes the one bundle larger] → the build already warns; loading pages on demand is a change of its own.

## Migration Plan

The migration adds two tables, a column and a constraint; existing rows need nothing else. An older server runs on the new schema, so going
back means deploying it again. Order of deployment: the server, then the web app. An existing CLI keeps working.
