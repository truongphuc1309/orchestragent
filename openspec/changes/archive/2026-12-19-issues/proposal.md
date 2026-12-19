# Proposal

## Why

Projects and statuses exist, but there is still nothing to put in them: the landing page is empty, "Create issue" is disabled and
every count shows 0. Issues are also what comments (Step 6) and agents (Step 7) attach to.

## What Changes

- Issues: create, view, edit and delete, each with a fixed key such as `WEB-12`, a title, a formatted description, a status, a
  priority, an assignee (a person) and a creator.
- Two lists instead of one (decided by the human, 2026-12-19): **My Issues**, the landing page, shows what is assigned to the person
  or was created by them; **All issues** shows the whole workspace. Each project page shows its own issues.
- List view with filters, and changing title, status, priority and assignee in place.
- An issue page with a properties panel and an **Activity** list: who created the issue, moved it, assigned it.
- Formatted text (Markdown) that is safe to show, and an editor for it.
- Deleting a status that still has issues asks which status they move to.
- Issues of an archived project can be read but not changed, and stay out of My Issues and All issues.
- **BREAKING** (addresses): the landing page moves to `/w/<key>/my-issues`; `/w/<key>/issues` now shows All issues.

Out of scope:

- Commands for issues, and choosing where issues go in `orchestragent status delete`: change `issue-commands`, which changes the daemon
  API. Decided for it already: `issue list | view | create | edit`, no `delete`; a command may move an issue to Done; Activity says
  "from the command line".
- The board, drag and drop and the shared order of issues: change `issue-board`. Until then the pages have the list only.
- Comments and live updates (Step 6), agents as assignees and attention flags (Steps 7 and 8), attachments (Step 15), search.
- Unassigning the issues of a member who leaves (P1), moving an issue to another project.

## Capabilities

### New Capabilities

- `issues`: issues of a project, their keys, who may change and delete them, the lists and filters, the issue page, its activity and
  its formatted text.

### Modified Capabilities

- `projects`: the project page shows the issues of the project.
- `statuses`: deleting a status that has issues moves them to a chosen status.
- `app-shell`: "All issues" joins the sidebar, and "Create issue" works.

## Impact

- **Daemon API (needs human review, small):** no new endpoint. `issueCount` of projects and statuses becomes a real number, and deleting
  a status can now answer `409 status.in_use`.
- **Database:** second migration of the schema `issue` (`issues`, `issue_events`, a number counter on `projects`).
- **Backend:** issue use cases and web endpoints in the area `issue`.
- **Frontend:** feature `issue`, shared `Markdown` and `MarkdownEditor`, four pages, sidebar and top bar. New packages `react-markdown`,
  `remark-gfm`, `remark-breaks`.
- **Documents:** `docs/PRD.md` and `docs/UI-SPEC.md` (already updated with this plan), `docs/TECHNICAL-DESIGN.md`,
  `contracts/daemon-api.yaml`, `PLAN.md`, `CLAUDE.md`.
