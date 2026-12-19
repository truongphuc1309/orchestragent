# Tasks

Group 3 changes the daemon API: ask the human to review it before merge (with design D5).

## 1. Business documents

- [x] 1.1 Update `docs/PRD.md`: section 7 (name and description limits, key unique in the workspace, archived projects read only, who
  changes them), 8.3 (order inside a category), 14 (projects and statuses get commands that change them) and 20 (limits). Verify by
  reading that it holds no technical detail and agrees with `specs/projects` and `specs/statuses`.
- [x] 1.2 Update `docs/UI-SPEC.md` 6.5 and 6.14 (no Lead column, archived projects last, what a plain member sees, up and down inside a
  category, the project page before issues). Verify that "lead" is gone from 6.5 and that each state in the specs is named.

## 2. Backend

- [x] 2.1 Add the migration `issue/V1__projects_and_statuses.sql` (design D2); verify with `SchemaIsolationIT` (the tables of `issue`) and
  `AuditColumnsIT`.
- [x] 2.2 Add the domain of `issue`: entities, value objects, enums, policies, failures, interfaces; verify with unit tests of every limit
  at its edge (0, 1, 80, 81 characters; key shapes; nine colours) and of the role tables.
- [x] 2.3 Add `ProjectService`, its repository and `IssueContext`; verify with `ProjectServiceTest` on fakes and a repository IT on Postgres:
  key taken by an archived project, same key in two workspaces, edit of an archived project refused, archive and restore twice.
- [x] 2.4 Add `StatusService` and its repository with the lock (design D3); verify with `StatusServiceTest` and an IT with two threads each:
  first use leaves one set, two deletes of the last two in a category, the same name twice, the 20th and 21st status.
- [x] 2.5 Add the web controllers and records (design D4); verify with an API IT: every role on every endpoint, outsider and unknown
  workspace give the same 404, a status or project of another workspace is not found, missing fields stay.
- [x] 2.6 Add `IProjectCounter` and count projects in the overview (web: archived too); verify with `WorkspaceServiceTest` and an IT with active
  and archived projects. Add the check against circles between areas to `LayerRulesTest`; verify that it fails when `workspace` imports
  `issue`.

## 3. Daemon API (review)

- [x] 3.1 Add the endpoints of design D4 to `contracts/daemon-api.yaml` with fixtures in `contracts/fixtures/issue/` (project, list, statuses,
  requests, the refusals), and to section 7 of `docs/TECHNICAL-DESIGN.md`. Verify that each fixture matches its schema through 3.2 and 3.3.
- [x] 3.2 Add the daemon controllers and records over the same use cases; verify with `ContractFixturesTest` and an IT: an admin's machine
  changes things, a plain member's gets 403, a role lowered a moment ago counts at once, a disconnected machine and a browser cookie get
  401, and the machine's token still cannot rename the workspace, change a role or invite.
- [x] 3.3 Add the wire types and codes to `oa_protocol`; verify with its fixture tests, one of them with an unknown colour.

## 4. CLI

- [x] 4.1 Add the shared workspace option and `signed_in::send` (design D6); verify with binary tests through the first command of 4.2: option
  before variable, neither, empty variable, key in lower case, unknown workspace in the known words.
- [x] 4.2 Add `project list`, `view`, `create`, `edit`, `archive`, `restore` with `--json`; verify with binary tests against wiremock: text and JSON,
  refusals leave standard output empty, `edit` without a field exits with 2 and sends nothing, names safe for the terminal, and a dropped
  connection or a 503 on `create` sends exactly one request and keeps the credentials.
- [x] 4.3 Add `status list`, `create`, `edit`, `move`, `delete` with `--json`; verify with binary tests: name in any case, unknown name, unknown
  colour lists the nine, `move` sent once when the connection drops, `delete` asks nothing.
- [x] 4.4 Update `README.md` (commands, `ORCHESTRAGENT_WORKSPACE`), `.env.example`, section 6 of `docs/TECHNICAL-DESIGN.md` (with `daemon status`
  in place of `status`) and `.claude/rules/cli-structure.md`; verify that the README commands run as written against the E2E server.

## 5. Web app

- [x] 5.1 Add `features/project` (schemas, API, hooks, permissions, key suggestion, form dialog, table with row menu) and `ProjectsPage`;
  verify with unit tests per file: the suggestion stops after the key is edited, server refusals shown at their field, no actions for a
  member, loading, empty and error states.
- [x] 5.2 Add the project page, the routes and the project list in the sidebar (folding, collapsed, phone drawer, failed load); verify with
  unit tests and that "Projects" is no longer disabled.
- [x] 5.3 Add `features/status` (palette, dot and lozenge, colour picker, form and delete dialogs) and `StatusesPage` in the settings; verify
  with unit tests: buttons disabled at the edges and on the last of a category, colour names for the keyboard and screen readers, read only
  for a member.
- [x] 5.4 Show the archived count on Settings > Information; verify with the tests of `WorkspaceOverview`.

## 6. Whole system

- [x] 6.1 Add `e2e/tests/projects-and-statuses.spec.ts`: a project and a status made in the browser are listed by the real binary; the binary
  creates a project, adds "Code review" and moves it up; the browser shows both after a reload. Verify that the whole E2E suite passes.
- [x] 6.2 Break the rules one at a time, see the right test fail, restore: role check missing in each service, membership check missing, lock
  removed, last of a category, limit of 20, edit of an archived project, a change sent twice, names printed unfiltered. Verify by listing each
  edit and its failing test in the closing message.
- [x] 6.3 Run `./mvnw verify`, `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` and
  `npm run typecheck`, `lint`, `test`, `build`; verify that all pass.
- [x] 6.4 Check by hand in a real browser against the dev database (take a `pg_dump` first): create, archive and restore a project; add, move and
  delete a status; as admin and as member; both themes; 390 px wide; keyboard only. Verify by reporting what was seen and what was not checked.
- [x] 6.5 Record the state and the decisions in `CLAUDE.md` (and remove "not committed yet" from sections that are committed) and `PLAN.md`
  (Step 4; Step 8: `daemon status`); verify against `git log`.
