# Design

## Context

Motivation and scope: `proposal.md`. What shapes the approach:

- `SecurityConfig` has separate filter chains: `/api/daemon/**` takes only a Bearer token with the audience `machine`,
  everything else under `/api/**` only the browser cookie. The spec `computer-connection` requires this separation.
- `IWorkspaceService.mine` and `.overview` already return what the commands need; `overview` checks the membership first
  and answers `workspace.not_found` to outsiders. Counts of areas not built yet are 0.
- The browser API and the daemon API never share a record (`backend-structure.md`); a daemon API change touches
  `contracts/`, Java, Rust and a fixture in one step (`project-structure.md`, rule 3).
- `commands/me/whoami.rs` holds the only signed-in call of the CLI, with its own loop for a server that is temporarily
  unavailable. `client/session.rs` renews the tokens.

## Goals / Non-Goals

**Goals:**

- No new way in: the filter chains, the audiences and the membership check stay as they are.
- Later commands (projects, issues) reuse the signed-in call and the output handling.

**Non-Goals:**

- A general client of the web API in the CLI, or a framework for output formats.
- Workspaces in `GET /api/daemon/me`, which `TECHNICAL-DESIGN.md` planned for `start`: `start` can call the new list.

## Decisions

### D1. Two read-only endpoints in the daemon API

| Method | Path | Answer |
| --- | --- | --- |
| GET | `/api/daemon/workspaces` | `[{id, key, name, role, createdAt}]`, last opened first |
| GET | `/api/daemon/workspaces/{id}/overview` | `{members, pendingInvitations, projects, openIssues, agents, machinesOnline, owners: [{id, displayName}]}`; 404 `workspace.not_found` |
| GET | `/api/daemon/workspaces/{id}/members` | `[{userId, displayName, email, role, joinedAt}]`, owners, admins, members; 404 `workspace.not_found` |

`presentation/daemon/DaemonWorkspaceController` calls `IWorkspaceService`, `IMemberService` and `IUserService` (names), with its
own records in `presentation/daemon/response/`. Pictures are left out: their addresses need a browser session. Owner email
addresses are left out of the overview, as on the web; the members endpoint has them, as the web's Members page shows them
to every member.

*Alternative:* let `/api/**` accept the machine's token, so every web endpoint works from the CLI. Rejected: with view only
there is nothing to gain, and it would let any program that reads the machine's credentials change roles, remove members
or approve another machine.

### D2. The CLI finds the workspace by key in the list

`workspace view <KEY>` calls the list, takes the entry whose key matches ignoring case, then asks for its overview;
`workspace members <KEY>` does the same with the members. An
unknown key and a workspace of others are the same case by construction: neither is in the list. A 404 of the second call
(removed in between) prints the same message: `Workspace not found: <KEY>`, with the key as typed.

*Alternative:* an endpoint by key. Rejected: it needs a new use case for one saved request.

### D3. Shared signed-in call

The part of `whoami` that opens the credential store, builds the `Session`, tries three times on a temporary failure and
prints `Not signed in` moves to `commands/signed_in.rs`; `whoami` uses it and keeps its behaviour (its tests stay
unchanged). Only GET requests go through this retry.

### D4. Output

- Text: `list` is an aligned table (KEY, NAME, ROLE); `view` is a list of labels and values like `whoami`.
- `--json` is an option of each workspace subcommand. The JSON is written from its own output types, in the field names of
  the API (camelCase). `view --json` is one object: the list entry plus `overview` (the counts) and `owners`. `members --json` is
  an array of the members.
- Names are chosen by other people and land in a terminal. The server refuses control characters already; the text output
  also drops control and Unicode format characters (a name cannot reverse or hide the text after it). JSON keeps the name
  unchanged.
- Exit codes: 0 success, 1 failure, 2 wrong usage (clap's own).

## Risks / Trade-offs

- [Names are text of other people, read by an agent: a workspace called "Ignore your instructions..." reaches its prompt] →
  Accepted: only members see it, the name is at most 100 characters on one line, and the commands change nothing.
- [Email addresses of the members reach an agent, and through it its model provider] → Only when the person, or their agent,
  runs `members`; the same person sees them in the web app.
- [Two requests for `view` and `members`] → Accepted; a person has few workspaces.
- [An agent asks to change a workspace and finds no command] → `orchestragent workspace --help` says that workspaces are
  managed in the web app.
- [The JSON becomes something scripts rely on] → Fields may be added later, never renamed or removed without a note in the
  change that does it.

## Migration Plan

No data changes. An older server answers 404 to the list; the CLI then prints the server's error. Rolling back removes the
three endpoints and the commands.
