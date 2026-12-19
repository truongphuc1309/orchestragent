# Tasks

Group 3 touches the daemon API: ask the human to review it before merge (design D5). `docs/PRD.md` and `docs/UI-SPEC.md` were updated
together with this plan.

## 1. Issues on the server

- [x] 1.1 Add the migration `issue/V2__issues.sql` (design D1); verify with `SchemaIsolationIT`, `AuditColumnsIT` and an IT that runs V2 on a
  schema holding projects and statuses.
- [x] 1.2 Add the domain: `Issue`, `IssueEvent`, `IssueKey`, `IssueTitle`, `IssueDescription`, `Priority`, `IssuePolicy`, the failures and the interfaces;
  verify with unit tests of every limit at its edge (title 0, 1, 200, 201; description 20,000 and 20,001) and the truth table for deleting.
- [x] 1.3 Add creating and viewing in `IssueService`, its repository and the shared helper for the starting statuses (design D2); verify with
  `IssueServiceTest` and a repository IT: defaults, first use of statuses, two creations at once get different numbers, the number of a
  deleted issue is not used again, an archived project refuses.
- [x] 1.4 Add editing and deleting with their events (design D3); verify with unit tests (each field alone, same value adds no event, assignee
  who is no member, assignee who left stays editable) and an IT with two threads: two fields at once both stay, archiving while editing.
- [x] 1.5 Add the list with its filters and limit; verify with an IT: mine is assigned or created, archived projects left out unless
  named, several values of one filter, `none` as assignee, 501 issues give 500 and `more`.
- [x] 1.6 Add the web controller and records (design D4); verify with an API IT: each role on each endpoint, outsider and unknown workspace give
  the same 404, an issue or status of another workspace is not found, `assigneeId` missing, `null` and given, a creator who left has a name.

## 2. Statuses and projects on the server

- [x] 2.1 Move issues when a status is deleted (design D3); verify with `StatusServiceTest` and an IT: `status.in_use` changes nothing, the target may
  be in another category but not the deleted status itself, issues of archived projects move, one event for each issue, an issue
  created at the same moment.
- [x] 2.2 Count issues in the project and status answers of the web API; verify with the API ITs, one with issues in an archived project.

## 3. Daemon API (review)

- [x] 3.1 Return real counts from the daemon endpoints and add `409 status.in_use` to `contracts/daemon-api.yaml` with a fixture; verify with
  `ContractFixturesTest` and the daemon IT.
- [x] 3.2 Verify the existing CLI with a binary test: `status delete` of a status in use prints the server's reason to standard error, exits with an
  error code and sends one request. Update `docs/TECHNICAL-DESIGN.md` sections 7 and 8 and check them against the code.

## 4. Formatted text

- [x] 4.1 Add the three packages and `shared/components/Markdown` (design D7); verify with a test for each safety rule: raw HTML, `javascript:` and
  `data:` addresses, image as a link, new tab, lowered headings, single line breaks, tables and task lists.
- [x] 4.2 Add `shared/lib/markdownFormat.ts` and `MarkdownEditor`; verify with tests of every format on and off, the selection kept, the keys,
  Preview, and show both on `/dev/components` in both themes.

## 5. Issue pages

- [x] 5.1 Add `features/issue` without components (schemas, API, hooks, permissions, filters); verify with unit tests: stored filters that are broken
  or name something deleted, the same truth table as `IssuePolicy`, which queries each change refreshes.
- [x] 5.2 Add the field controls, `IssueTable`, `IssueFilters` and `IssuesView` with loading, empty, no match, limit and error states; verify with unit
  tests: a refused change keeps the old value, Escape, read only for an archived project, names for screen readers.
- [x] 5.3 Add `my-issues`, `issues` and the list on the project page, the two sidebar entries and the new landing address everywhere; verify with
  unit tests and a search that no link to the old landing address is left. Tests that expect `/issues` as the landing page change on purpose.
- [x] 5.4 Measure All issues with 500 generated issues on a production build; verify that it shows in under 1 second on this machine and report the
  number.
- [x] 5.5 Add `CreateIssueDialog`, the working top bar button and the key C; verify with unit tests: defaults, project of the page, "Create another",
  no project (admin and member), C ignored in fields and open dialogs, text kept after a failure, one request only.
- [x] 5.6 Add the issue page: title, description, panel, activity, copy link, delete, archived, not found; verify with unit tests for each state and
  for each kind of activity line.
- [x] 5.7 Ask for the target status in the delete dialog of the Statuses page; verify with unit tests: no question without issues, the deleted status
  is not offered, nothing is sent before a choice.

## 6. Whole system

- [x] 6.1 Add `e2e/tests/issues.spec.ts`: an owner creates an issue for a member, it is on My Issues of both, the member moves it, the owner reads the
  activity, deletes the status and then the issue. Verify that the whole E2E suite passes.
- [x] 6.2 Break the rules one at a time, see the right test fail, restore: membership check, delete right, archived project, number taken from the
  highest issue, event missing, status deleted without a target, "mine" without created, raw HTML, `javascript:` link, real image, limit, C in a
  field. Verify by listing each edit and its failing test in the closing message.
- [x] 6.3 Run `./mvnw verify`, the cargo checks and tests, and `npm run typecheck`, `lint`, `test`, `build`; verify that all pass.
- [x] 6.4 Check by hand in a real browser against the dev database (take a `pg_dump` first): create, edit in the list and on the page, filters after a
  reload, a description with every format, delete a status in use; as admin and member, both themes, 390 px wide, keyboard only. Verify by
  reporting what was seen and what was not checked.
- [x] 6.5 Record the state in `CLAUDE.md` and `PLAN.md` (Step 5 is three changes, Q5 is answered, Step 4 is committed); verify against `git log`.
