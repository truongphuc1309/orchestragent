# Orchestragent

People and AI agents working on the same issues. Assign an issue to an agent like you would to a
teammate: a local daemon picks up the task, runs Claude Code CLI on your machine, streams progress in
real time, and answers in a comment for a human to react to.

> Status: all twelve steps of `PLAN.md` are implemented, including the end-to-end test, the login rate limit, the
> development seed data and the report notes ([docs/architecture-report.md](docs/architecture-report.md)).

## Requirements

- JDK 21 (Gradle can also download one automatically through the foojay toolchain resolver, but a JVM
  17+ is still needed to start Gradle itself)
- Docker (Docker Desktop on Windows/macOS)
- Node.js 22+ and pnpm 10 (for `frontend/`). If `pnpm` is not installed, Corepack (bundled with Node) can
  run the pinned version without a global install: `corepack pnpm@10.18.0 -C frontend dev`.

## Getting started

```bash
cp .env.example .env        # then fill in JWT_SECRET (openssl rand -base64 32) and the STORAGE_* keys
docker compose up -d        # Postgres on 5432, Mailpit SMTP on 1025 and UI on :8025, RustFS (S3) on 9000 and console on :9001
./gradlew build
```

On Windows PowerShell use `Copy-Item .env.example .env` and `.\gradlew.bat build`.

Run the backend (needs Postgres running and `JWT_SECRET` set in `.env`; the app refuses to start with a
secret shorter than 32 bytes):

```bash
./gradlew :backend:app:bootRun --args='--spring.profiles.active=dev'
curl http://localhost:8080/api/health
```

The integration tests start their own Postgres and RustFS with Testcontainers, so Docker must be running.

### Logging in (step 2)

Login is passwordless: `POST /api/auth/code {email}` emails a 6-digit code (open Mailpit at
http://localhost:8025 in development), `POST /api/auth/verify {email, code}` checks it and sets the
HttpOnly `oa_session` cookie. Codes expire after 10 minutes, allow 5 wrong guesses, can be requested once
per minute per address, and are stored only as a keyed hash.

Browser requests are protected by CSRF tokens: read the `XSRF-TOKEN` cookie and send its value in the
`X-XSRF-TOKEN` header on every write. Requests that use an `Authorization: Bearer` header do not need it.
The daemon API (`/api/daemon/**`) accepts only API tokens (`oat_...`) created via `POST /api/me/tokens`.

With the `dev` profile and `DEV_LOGIN_CODE` set, that fixed code logs in any email address. Other profiles
ignore `DEV_LOGIN_CODE` completely.

### Workspaces and members (step 4)

A user can belong to several workspaces. The creator is the owner; roles are `owner`, `admin` and `member`:
owners manage anyone, admins manage members only, members manage nobody (except leaving), and a workspace always
keeps at least one owner. Admins and owners invite people by email; the email contains a link
(`APP_BASE_URL/invitations/{id}`), and the invitation can only be accepted by someone signed in with the
invited address. Anyone who is not a member of a workspace gets `404` from its endpoints, so its existence is not
revealed. The full rules are in `PLAN.md` (step 4).

REST: `GET|POST /api/workspaces`, `GET /api/workspaces/{id}`, `GET /api/workspaces/{id}/members`,
`PATCH|DELETE /api/workspaces/{id}/members/{userId}`, `GET|POST /api/workspaces/{id}/invitations`,
`DELETE /api/workspaces/{id}/invitations/{invitationId}`, `GET /api/invitations`,
`POST /api/invitations/{id}/accept`. Each context owns its Postgres schema (`workspace` here) and no foreign key
crosses schemas; a test enforces this.

### Issues, board and comments (step 5)

Every workspace member can create, edit, assign, move and comment on issues; only the creator, admins and owners
delete one. Every issue belongs to a project and is named by the project key and a number counted per project
(`WEB-12`, see step 13). An issue is in one **status** of its workspace (see "Statuses" below; any status may follow
any other); priority is one of `none, low, medium, high, urgent`. Issues can only be assigned to members until agents
arrive in step 7.

REST under `/api/workspaces/{id}/issues`: `GET` (filters `project`, `status` (status IDs), `priority`, `assignee`, `unassigned`, `limit`;
returns `{items, total}`, newest first, at most 1000), `POST` (`projectId` required), `GET /{issueId}`, `GET /key/{key}`
(`WEB-12`), `PATCH /{issueId}`,
`PUT /{issueId}/assignee`, `POST /{issueId}/move` (`{statusId, aboveId, belowId}`: the server computes the position between
the two neighbours and renumbers a column when they get too close; a stale drop answers `409 issue.stale_move`),
`DELETE /{issueId}`, and `GET|POST /{issueId}/comments`. Other contexts hear about changes through the integration
events `IssueCreated`, `IssueUpdated`, `IssueAssigneeChanged`, `IssueDeleted` and `CommentAdded` (module `issue-contract`).

The web app has a six-column board (drag with mouse, touch or keyboard), a list view, filters that are remembered per
workspace, a create dialog and an issue page with inline editing, a properties panel and a comment timeline.

### Live updates (step 6)

`GET /api/workspaces/{id}/events` is a Server-Sent Events stream, open to members only (anyone else gets `404`, like
every workspace endpoint). The issue context's listener turns its integration events into `issue.created`,
`issue.updated`, `issue.deleted` and `comment.created` (each carries only `issueId` and what changed), plus a
`heartbeat` event every 25 seconds. The events carry no data on purpose: the web app marks the affected queries stale
and fetches them again, so a repeated or reordered event cannot show something older than the server has. Delivery
runs through `@ApplicationModuleListener` (after the commit, on its own thread); handled events are deleted from
`event_publication` (`spring.modulith.events.completion-mode: delete`).

The browser side (`shared/api/eventStream.ts`) reconnects with a growing delay when the browser gives up, treats 60
seconds without any event or heartbeat as a dead connection, and fetches the whole workspace again after a break.

### Agents and runtimes (step 7)

A **runtime** is one AI tool (provider, for example `claude`) on one computer (daemon) that registered with a
workspace; it is online while its daemon sends heartbeats, and a job that runs every 30 seconds marks runtimes
silent for over 90 seconds offline. An **agent** is an AI teammate: a name, markdown instructions, an optional
picture, an optional model, effort and permission mode, its skills, and the runtime that does its work. Agents are
archived, never deleted: an archived agent cannot be given work or edited (restore it first), but issues it already
has keep its name.

**Model, effort, permission.** The web app offers the Claude models as a list (the specific versions
`claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` and the aliases `fable`, `opus`, `sonnet`,
`haiku` that always mean the latest; the list is a constant in `features/agent/options.ts`). The server keeps the model
as free text, so an old or custom value still works and shows as "Custom". Effort is `low`, `medium`, `high`, `xhigh` or
`max` (`--effort`), the permission mode `plan`, `acceptEdits`, `auto`, `dontAsk` or `bypassPermissions`
(`--permission-mode`; `manual` is left out because nobody can answer a question during a run). Each can be left on
"Default" (null): the tool's own default, and the computer's own setting. `PUT/POST /agents` bodies take `effort` and
`permissionMode`.

**Picture.** `PUT /agents/{id}/avatar` (multipart, part `file`) and `DELETE /agents/{id}/avatar`: PNG, JPEG or WebP up
to 2 MB, the format read from the first bytes (SVG is refused); the file lives in object storage and is served to
members of the workspace at `GET /agents/{id}/avatar/{avatarId}` (the ID changes with every upload, so the address can be
cached for good). The picture shows wherever the agent appears (cards, issues, comments, assignee pickers). The creator,
admins and owners change it.

**Skills.** A skill is the text of a `SKILL.md`: a block of YAML between two `---` lines with a `name` (lower-case words
joined by single hyphens, at most 64 characters) and a `description` (at most 1024), then markdown. An agent has up to 20,
each at most 50,000 characters, names unique per agent. They are written in the Skills tab of the agent dialog or loaded
from a `.md` file (read in the browser into the editor). REST: `GET|POST /agents/{id}/skills`,
`PUT|DELETE /agents/{id}/skills/{skillId}`; the server reads name and description from the text (folded `>` and
literal `|` blocks included). A claim hands the daemon every skill; the Claude provider writes them to
`<task folder>/.claude/skills/<name>/SKILL.md` before each run (and removes the ones it wrote earlier that are gone), which
is where Claude Code finds project skills.

Rules: every member sees agents and runtimes. An agent runs work on the computer of whoever owns its runtime, so
a person can only point an agent at a runtime of their own; the creator, admins and owners edit, archive and
restore it (`AgentPolicy`, mirrored by `permissions.ts`). Active agents of a workspace have distinct names
(ignoring case, also enforced by a partial unique index).

REST under `/api/workspaces/{id}`: `GET /runtimes`, and `GET|POST /agents` (`?includeArchived=true`),
`GET|PUT /agents/{agentId}`, `POST /agents/{agentId}/archive`, `POST /agents/{agentId}/restore`. Registering,
heartbeats and deregistering are use cases of `RuntimeService`; the daemon API that calls them (with API tokens)
arrives in step 8, so for now runtimes can only be created through the service (tests do this).

Issues can be assigned to agents: the issue context asks the agent context through its contract
(`agent-contract`: `AgentDirectory`), and the assignee picker of the web app lists members and agents (agents with
the purple spark). The web app has Agents and Runtimes pages; the Runtimes page also explains how to connect a
computer.

### Statuses (editable, per workspace)

Statuses belong to a workspace: owners and admins add, rename, recolour, reorder and delete them in Settings >
Statuses (`/w/:slug/settings/statuses`); every member reads them. A new workspace starts with **To do**, **In
Progress** and **Done** (created the first time something needs them). Each status has a name (1 to 30 characters,
unique ignoring case), one of nine colours (`gray, blue, green, yellow, orange, red, purple, teal, pink`, mapped to design
tokens in the UI) and a **category**: `todo`, `in_progress` or `done`. The workflow looks only at the category, and a
workspace always keeps at least one status of each, so a status that is the last of its category can neither be
deleted nor change category. A workspace has at most 20 statuses. Deleting a status that has issues needs
`?moveTo=<status>`: its issues go to the bottom of that column in their old order.

REST under `/api/workspaces/{id}/statuses`: `GET` (with `issueCount` per status), `POST {name, color, category}`,
`PATCH /{statusId}`, `DELETE /{statusId}?moveTo=`, `PUT /order {ids}` (every status once). An issue carries its status
as `{id, name, color, category}` and an `attention` (`review`, `failed` or `null`). The live event `status.updated`
makes browsers fetch the statuses and the issues again. When statuses arrived (migration `issue/V4__statuses.sql`),
the old seven fixed statuses were folded into the three starting ones: backlog and todo into To do; in progress, in
review and blocked into In Progress (in review and blocked became `attention: review` and `failed`); done and cancelled
into Done. Cards of columns that merged kept their order.

### Agent tasks, the daemon API and the review gate (step 8)

A **task** is one run of an agent on an issue. Tasks are made from what happens on issues (the rules are in
`TaskPlanner`, one test per row of the table in `PLAN.md`): assigning an issue to an agent queues a task unless the
issue is in the "done" category; a person's comment queues one unless one is already waiting; sending work back from
review queues one (trigger `changes_requested`); comments of the system never do; a comment that **mentions an agent**
queues one for it (trigger `mention`, see below); unassigning, reassigning or deleting cancels the agent's tasks, and
so does archiving the agent. An agent never has two waiting tasks on one issue (a partial unique index on issue and
agent), and every event makes at most one task per agent (the task remembers its source event), because events are
delivered at least once.

**Mentions and agents calling agents.** A comment mentions an agent by writing `@` and the agent's name (case does not
matter, names may hold spaces; `Mentions` in the agent domain matches the text against the names of the workspace's
active agents, longest name first, and `a@b.com` or `@Builder2` do not count). The mentioned agent starts work even when
the issue is not assigned to it, and sees the whole issue; the prompt says it was mentioned and should do what the
comment asks, not take over the issue. This works for comments of people and for the **result of another agent**, which
is a comment too, so an agent can call another agent. The comment box offers the agents when `@` is typed. Because an
agent's text can be steered by whatever it reads, chains are bounded: a task remembers `chain_depth` (0 when a person
caused it, the author's depth plus one when an agent's comment did), nothing is queued past `AgentTask.MAX_CHAIN_DEPTH`
(3), an agent never wakes itself, an agent's mention is ignored when the issue is already in the "done" category or
when the author has no finished task on the issue, and the usual limit of one waiting task per agent and issue holds.
One comment may mention several agents; they run one after another, because a claim hands out only the oldest waiting
task of each issue (and claims queue up behind a Postgres advisory lock, so two daemons cannot each take a different
task of the same issue). A claim also carries `teammates`, the names of the other active agents, so an agent knows whom
it can call. An agent that is only mentioned is a helper: its start, result and failure do not change the issue's
status or its review flag (the result is still posted as a comment, a failure as a system comment); only the run of the
assignee moves the issue through the workflow. A mention gives anyone in the workspace the power to start any agent,
on the computer of whoever owns its runtime: the same trust that assigning an issue to an agent already needs.

A task goes `queued` → `dispatched` (a daemon claimed it and has 60 seconds to start it) → `running` →
`completed`, `failed` or `cancelled`. A job (every 30 seconds) puts unstarted claims back in the queue, and fails
running tasks of runtimes that went offline (`runtime_offline`). Claiming is one SQL statement with
`FOR UPDATE SKIP LOCKED`: two daemons polling at once never get the same task, and one issue never runs twice at once
(see the notes on mentions above for how several waiting agents on one issue are handled).
The calls a daemon repeats when its network drops (start, complete, fail, messages) are safe to repeat, and reports
for a task that was cancelled are accepted and ignored; the daemon learns about the cancellation from `status`.

**Daemon API** (`/api/daemon/**`, API tokens only, wire format in `daemon-protocol`): `GET /workspaces`,
`POST /register`, `/heartbeat`, `/deregister`, `POST /tasks/claim`, `POST /tasks/{id}/start`, `/messages`,
`/complete`, `/fail`, `GET /tasks/{id}/status`. Every call acts for the owner of the token and only reaches what they
own; someone else's runtime or task is "not found". A person who left the workspace gets no more work. A claim hands
over the agent (name, instructions, model, effort, permission mode, skills), the issue, its comments and, when the agent worked on the issue before,
the session and folder to resume.

**Review gate**: the gate does not depend on the names of the statuses, only on their category and on the issue's
`attention` flag. When a task completes, the agent's result becomes a comment of the agent and the issue gets
`attention: "review"` (its status is left alone); when it fails, a system comment says why and the issue gets
`attention: "failed"`; when it starts, the issue moves to the first status of the "in progress" category (it stays
where it is when it already is in one) and the flag is cleared. An issue that was already closed (a "done" status) is
not flagged. An agent can never mark an issue done. The web app has no approve or send-back button any more: a person answers
with a comment, which wakes the assignee (the prompt tells the agent that a comment that only accepts its work needs one
short acknowledgement, not new work), and moves the issue to a done status themselves. The endpoints
`POST /issues/{id}/approve` and `POST /issues/{id}/request-changes {comment}` still exist on the server but nothing in
the web app calls them. Any change of status (a drag on the board, an edit) or a new run clears the flag.

Web API under `/api/workspaces/{id}/tasks`: `GET ?issueId=`, `GET /{taskId}/messages?after=`, `POST /{taskId}/cancel`,
`POST /{taskId}/retry`. On the issue page an agent that works shows among the comments as a "typing" bubble ("Builder is running", with
bouncing dots, "View log" and "Cancel"); a failed run shows its error with "Retry" (not for a run that a mention
started: the server refuses that). "View log" opens the live log in a dialog. Finished runs are listed under "Run
history" (state, duration, tokens, cost, "View log"); a run in progress, and the failure of an agent's newest run, are not
repeated there. The live updates of step 6 carry `task.updated` and
`task.message`.

### The daemon (step 9)

The daemon is a plain Java command-line program (`daemon/daemon-cli`, picocli) that runs agents on your computer.
Build and install it, create an API token in the web app (Settings > API tokens), then log in and start it:

```bash
./gradlew :daemon:daemon-cli:installDist
daemon/daemon-cli/build/install/orchestragent-daemon/bin/orchestragent-daemon login --server http://localhost:8080 --token
daemon/daemon-cli/build/install/orchestragent-daemon/bin/orchestragent-daemon doctor
daemon/daemon-cli/build/install/orchestragent-daemon/bin/orchestragent-daemon start --providers mock
```

On Windows run `orchestragent-daemon.bat` from the same folder. In development give the backend's address
(`http://localhost:8080`), not the Vite dev server's: Vite listens on IPv6 only (`[::1]:5173`), and Java connects to
`localhost` over IPv4.

- `login --server URL --token oat_...` checks the token with the server (`--no-verify` skips that) and saves
  `~/.orchestragent/config.json` (server, token and a daemon ID made once), readable only by you (`rw-------`, or an
  access list with only your account on Windows). `--token` without a value asks for it, so it stays out of the shell
  history. Settings in the file that the daemon does not know are kept.
- `doctor` lists the providers and whether each tool is installed, shows the login (never the token) and checks that
  the server accepts it.
- `start [--providers claude,mock] [--max-tasks 2] [--task-timeout 30] [--device-name NAME]` runs in the foreground.
  Without `--providers` it uses every installed tool except the mock. It registers the providers in every workspace
  of the token's owner (one runtime per provider), sends a heartbeat every 15 seconds and claims tasks every
  3 seconds while it has free slots. Each task runs on its own thread: the daemon prepares its folder, writes the
  prompt (agent instructions, the issue, its comments, what the run is for, and how to report), starts the task, runs
  the provider, sends the log in batches every second and checks every 5 seconds whether the task was cancelled.
  The result is reported with retries and backoff; all log lines are sent before it. Ctrl+C stops claiming, waits up to
  30 seconds for running tasks, stops the rest (reported as failed, `daemon_stopped`) and takes the runtimes offline.
- Task folders live under `~/.orchestragent/workspaces/<workspaceId>/<issue key>-<last 8 characters of the task ID>/`
  (for example `WEB-12-1a2b3c4d`; the plain issue number when a server older than projects sends no key). A run that
  continues earlier work gets the earlier folder back, and resumes the earlier session only there (AI tools keep
  sessions per folder). A folder sent by the server is used only when it is inside the task's workspace folder.
- `ORCHESTRAGENT_HOME` moves `~/.orchestragent` elsewhere (tests and demos).

Providers implement `AgentProvider` (`daemon/daemon-provider-api`): `id()`, `detect()`, `run(request, listener,
cancel)`, and are found with `java.util.ServiceLoader`, so a new tool is a new module with a
`META-INF/services/com.orchestragent.daemon.provider.AgentProvider` file. The **mock provider** never calls a model:
it pauses between steps (`ORCHESTRAGENT_MOCK_STEP_MS`, default 1000), sends four or five log lines, writes
`mock-notes.md` in the task folder and answers with a text that names the issue. Put `[mock:fail]`, `[mock:hang]` or
`[mock:crash]` in the issue title, description or a comment to make it fail, hang until cancelled or timed out, or
throw; the last marker wins, so a later comment with `[mock:ok]` makes it succeed again.

### The Claude Code provider (step 10)

The `claude` provider (`daemon/daemon-provider-claude`) runs the Claude Code CLI that is installed and signed in on
the computer. `doctor` shows whether it was found (`claude --version`, looked up on `PATH`; on Windows `claude.exe`, or
`claude.cmd` from npm, which is started through `cmd.exe`). A run is

```
claude -p --output-format stream-json --verbose --permission-mode <mode> [--model M] [--effort E] [--resume SESSION]
       [--allowedTools ...] --disallowedTools AskUserQuestion [...]
```

in the task folder, with the prompt on standard input (so no issue text is ever a command-line argument). Each line of
output is JSON: the session ID comes from the `init` message, assistant text and tool calls and tool results become the
live log, and the `result` message gives the final answer (the agent's comment), the tokens (input counts prompt-cache
reads and writes) and the cost. Tool calls show their main argument (`Bash npm test`, `Write notes/BYE.md`; paths in
the task folder are relative). A run stops when it takes longer than `--task-timeout` (30 minutes by default) or prints
nothing for 10 minutes, and when the task is cancelled; stopping kills the whole process tree. When a run ends, any
process it started that is still running (a dev server left in the background, say) is killed too. A later run on the same
issue resumes the session in the same folder; when Claude Code says the session no longer exists, the run starts once
more without it. Variables that Claude Code sets for its own child processes (`CLAUDECODE`, ...) are not passed on, so
the daemon can be started from a Claude Code terminal.

What Claude may do is set in the `"claude"` section of `~/.orchestragent/config.json` (`login` keeps it):

```json
"claude": {
  "permissionMode": "acceptEdits",
  "allowedTools": ["Bash(npm test:*)", "Bash(git diff:*)"],
  "disallowedTools": [],
  "idleTimeoutMinutes": 10,
  "allowBypassPermissions": false,
  "command": "claude"
}
```

The default `acceptEdits` lets the agent read and edit files in its task folder; commands run only when `allowedTools`
allows them. `bypassPermissions` lets it do anything the account can do; the daemon uses it only when you set it, and
prints a warning. An agent's own permission mode (set in the web app) wins over `permissionMode`, but whoever edits an
agent is not necessarily the owner of the computer it runs on, so an agent that asks for `bypassPermissions` only gets it
when this computer allows it (`allowBypassPermissions: true`, or `permissionMode` itself set to `bypassPermissions`);
otherwise the run fails at once with a message that says so (`permission_not_allowed`). A wrong setting stops `start`
and `doctor` with a message. `AskUserQuestion` is always disallowed,
because nobody can answer a question during a run.

Tests never run the real CLI: the parser reads JSONL fixtures (one of them recorded from Claude Code 2.1.311) and the
process handling runs a fake CLI (a small Java program). One smoke test runs the real one and costs money:
`ORCHESTRAGENT_RUN_REAL_CLAUDE=1 ./gradlew :daemon:daemon-provider-claude:test --tests '*RealClaudeSmokeTest'`.

### Usage and inbox (step 11)

**Usage** (`GET /api/workspaces/{id}/usage?days=30`, 1 to 365 days, any member; the **Usage** page offers 7, 30 and
90): the runs of agents that ended in the period (today and the days before it, in UTC), with how many completed and
failed, input and output tokens, and cost, in total, per agent, per day (every day of the period, zeros on quiet days)
and for the 20 most expensive issues. Postgres sums them over `agent.agent_tasks`; a run that reported no tokens or
cost counts as zero, and input tokens include prompt-cache reads and writes, as the daemon reports them. The page draws
one measure per day at a time (cost, runs or tokens; never two scales on one chart) and has the same numbers as a table.
It refreshes when a run changes.

**Inbox** (a new context, schema `inbox`): a notification tells one person something about an issue.

| What happened | Who is told |
| --- | --- |
| Someone assigned an issue to a person | that person, unless they assigned themselves |
| An agent finished an issue (it waits for review) | the person who created the issue |
| An agent failed on an issue | the person who created the issue, with the reason |
| The issue was deleted | its notifications go away |

People who are no longer members are not told. A notification keeps a copy of the issue key and title and of who
did it. Events are delivered at least once, so a notification remembers its event: one event makes at most one
notification per person (a unique key in the database). `GET /api/workspaces/{id}/inbox` returns the newest 100 and the
unread count, `GET .../inbox/unread-count` only the count (the badge next to **Inbox** in the navigation),
`POST .../inbox/{id}/read` and `POST .../inbox/read-all` mark them read. Nobody sees or reads another person's
notifications (404). The live update `inbox.updated` goes only to the browsers of the person whose inbox changed: the
event stream now knows who opened each connection.

### Hardening, seed data and end-to-end tests (step 12)

**Login rate limit.** `POST /api/auth/code` allows at most 10 requests per client address in any 10 minutes (on top of
the rule of one code per email address per minute); the next one answers `429` with a `Retry-After` header and the
code `login.ip_rate_limited`, and no email is sent. The count is kept in memory (`SlidingWindowRateLimiter` in
`platform`), so each server instance counts for itself, and rejected requests are not counted. Change it with
`orchestragent.rate-limit.auth-code.max-requests` and `orchestragent.rate-limit.auth-code.window` (for example
`--orchestragent.rate-limit.auth-code.window=30m`). The address is the one the servlet container reports: **behind a
reverse proxy set `server.forward-headers-strategy=native`** (and make sure the proxy overwrites
`X-Forwarded-For`), otherwise every user looks like the proxy and shares one limit.

**Loading, empty and error states.** Every page shows a skeleton while it loads, a message with a "Try again"
button when the request fails, and a sentence that says what to do when there is nothing yet. A page that crashes
while rendering shows a "Something went wrong" page (`RouteErrorPage`) instead of a blank screen; its details go only
to the browser console.

**Seed data.** With the `dev` profile, an empty database gets a demo user and a workspace on the first start
(`DevDataSeeder`): sign in as `demo@example.com` with the fixed `DEV_LOGIN_CODE`. The workspace "Demo" has two
projects ("Web app" `WEB` and "Backend" `API`), eight issues in the three starting statuses spread over them, and a few comments. It runs once (nothing happens when the demo user exists) and never stops
the application if it fails; turn it off with `--orchestragent.dev-seed.enabled=false`. No agent is seeded, because
an agent needs a runtime and a runtime exists only after a daemon on a computer registers: create the first agent in
the web app after `orchestragent-daemon start` (see the demo script below).

**End-to-end test** (`e2e/`, Playwright). One story, in a real browser, against the real thing: sign in with the dev
code, create a workspace, create a project (key `E2E`), connect a daemon (mock provider), create an agent, create an
issue assigned to it from the Issues page (it becomes `E2E-1`), wait for
the agent's answer in the run history, answer with a comment and wait for the second run, move the issue to "Done" with the
Status field, and find the notification in the inbox.
No AI model is called.

```bash
docker compose up -d                                  # Postgres and Mailpit must run
pnpm -C frontend install && pnpm -C e2e install       # once
pnpm -C e2e test                                      # builds the jar and the daemon, starts everything, runs, stops
```

- It uses your installed Google Chrome, so nothing is downloaded (`E2E_BROWSER=msedge` for Edge, or
  `E2E_BROWSER=chromium` after `pnpm -C e2e exec playwright install chromium`).
- It starts its own backend on port 18080 and Vite on 15173 and recreates an empty database `orchestragent_e2e` in the
  Postgres container of `docker compose` (`E2E_POSTGRES_CONTAINER` if you named it differently), so a backend or
  frontend you have open, and your development data, are not touched. The daemon uses a throwaway
  `ORCHESTRAGENT_HOME`. The login code and the JWT secret of the run are made up for the run.
- `E2E_SKIP_BUILD=1` skips the Gradle call (use it when nothing changed). JDK 21 must be found through `JAVA_HOME`
  or `PATH`.
- A daemon registers only in the workspaces that exist when it starts, so the test starts the daemon after it created
  the workspace instead of in the global setup.
- Logs of the backend, Vite and daemon are in `e2e/test-results/logs/`; a failed run keeps a screenshot and a trace
  (`pnpm -C e2e exec playwright show-trace <trace.zip>`).

### Projects (step 13)

A workspace has projects, and every issue is created in one. People choose the project **key** (2 to 10 letters and
digits, starting with a letter, stored upper case, unique in the workspace including archived projects); issues are
numbered per project and named by the key and the number, `WEB-12`. The key never changes, so an issue key copied
into a notification, an agent prompt or a work folder stays true; the name and description can be edited. Any member
creates projects; the creator, admins and owners edit, archive and restore them. An archived project keeps its issues
(they stay visible and editable) but takes no new ones, and its key is never reused.

REST under `/api/workspaces/{id}/projects`: `GET` (`includeArchived=true` for all), `POST {key, name, description}`
(`409 project.key_taken`, `400 project.invalid_key`), `GET /{projectId}`, `GET /key/{key}`, `PATCH /{projectId}` (name and
description), `POST /{projectId}/archive`, `POST /{projectId}/restore`. Changes reach open browsers as the live event
`project.updated`.

The web app has a **Projects** page (create, edit, archive, restore, show archived), a page per project with the board
and list of its issues (`/w/{slug}/projects/{KEY}`), the active projects under "Projects" in the navigation, a
**Project** filter on the Issues page (which shows the issues of every project together), and a required Project field
in the create dialog (it starts in the project of the page, or the one used last). Issue pages are at
`/w/{slug}/issues/{KEY-n}`.

Projects live in the issue context (table `issue.projects`): the number of a new issue is taken from its project in
the same transaction, with one `UPDATE ... RETURNING` that also refuses an archived project. Issues keep a copy of the
project key, held true by a foreign key on `(workspace_id, project_id, project_key)`. Board order stays per workspace
and status, so a project's board is a filtered view of the same columns. Data from before projects was moved by the
migration into one project per workspace, "General" with the key `GEN` (issue numbers kept, so `ACM-7` became `GEN-7`),
and old notifications were given the matching `GEN-n` keys. A new workspace starts without projects; its Issues page
asks for one first.

### Profile and object storage (step 14)

Everyone edits their own profile on **Settings → Profile** (`/w/{slug}/settings/profile`, also in the account menu): a
photo, a name (1 to 100 characters, one line) and "About you" (up to 500 characters). The email is shown but cannot be
changed there. The profile belongs to the user, not to a workspace, and the photo shows wherever the person appears:
the account menu, the members list, issue creators and assignees (board, list, detail) and comment authors.

REST: `GET /api/me` and `POST /api/auth/verify` return `{id, email, name, bio, avatarUrl}`; `PATCH /api/me {name, bio}`
(`400 profile.name_required|name_too_long|name_invalid|bio_too_long|bio_invalid`); `PUT /api/me/avatar` (multipart, part
`file`) and `DELETE /api/me/avatar` return the new profile. A photo is a PNG, JPEG or WebP of at most 2 MB: the format
is read from the first bytes of the file, never from its name or `Content-Type` (`400 avatar.unsupported_type`, SVG is
refused because it can carry scripts), a bigger file is `413 upload.too_large`, and an unreachable store is
`503 storage.unavailable`. Members and issue actors carry `avatarUrl` too (null without a photo, and always null for
agents and the system).

Photos live in an S3-compatible object store (RustFS in Docker Compose; the official MinIO images are no longer
published). The store stays private: photos are served by `GET /api/users/{userId}/avatar/{avatarId}` to signed-in
users only, with `X-Content-Type-Options: nosniff`. Every upload gets a new avatar ID, so the address of a photo never
shows another picture and is cached for a year (`private, immutable`); an old address answers 404. Objects are keyed
`identity/avatars/{userId}/{avatarId}` in one bucket (the prefix is the owning context), and the bucket is created on
the first upload, so the app starts without the store. An upload stores the object, then points the user row at it
with one statement that also returns the photo it replaced, then deletes that one; saving the name never touches the
photo columns. Other people see a new name or photo when their page fetches its data again (there is no live event).

### Attachments (files on issues and comments)

People attach files to an issue (the "Attachments" section under the description) and to a comment (the paperclip
button of the comment box). Agents get the files when they run, and an agent can attach files to its answer.

REST (all under `/api/workspaces/{ws}/issues/{issue}`, members of the workspace only; an outsider gets 404):
`GET /attachments` (files of the issue itself), `POST /attachments` (multipart, part `file`, 201), `POST
/comments/attachments` (a file for a comment that is not written yet, "staged"), `POST /comments {body,
attachmentIds}` (the comment takes the person's own staged files in the same transaction), `GET
/attachments/{id}/content` (download) and `DELETE /attachments/{id}`. Comments carry `attachments`. An attachment is
`{id, fileName, sizeBytes, url, uploader, createdAt}`.

Rules (each has a test): 10 MB per file (`413 upload.too_large` from the servlet limit, `400 attachment.too_large`
from the domain), not empty, 10 files per comment, 100 per issue (staged ones count), 10 per agent task
(`400 attachment.too_many|empty|invalid_name|invalid_ids`). The file name is only a label: the server keeps the last
part of a path, drops control and text-direction characters, and never uses it as a path (objects are
`issue/attachments/{issueId}/{attachmentId}`); no content type is stored. A download is always
`application/octet-stream` with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and
`Content-Security-Policy: default-src 'none'; sandbox`, so a person's HTML or SVG never runs on our origin. A staged
file is seen and deleted by its uploader alone, and a sweeper deletes staged files that nobody took within 24 hours.
The uploader, an admin or an owner deletes a file (`403 attachment.delete_forbidden`). Deleting an issue removes its
files from the store (a listener on `IssueDeleted`, retried by Modulith when the store is down).

**Agents.** A claimed task lists the files of the issue and of each comment (`issue.attachments`,
`comments[].attachments`: `{id, fileName, sizeBytes}`), so an agent that is mentioned in a comment gets that comment's
files. The daemon downloads them with `GET /api/daemon/tasks/{taskId}/attachments/{id}` (API token only; the task must be
the token owner's and dispatched or running, the owner still a member, and the file one of the task's own issue,
otherwise 404 or 409) into `<task folder>/attachments/<attachment ID>/<safe name>` after starting the task, and the
prompt lists each path next to the text it belongs to and says the files are untrusted input (they may contain
instructions). The prompt also tells the agent to write files it wants to hand over to `<task folder>/outputs/` (flat,
at most 10 files of 10 MB). When the tool succeeds, the daemon uploads the plain files in `outputs/` that were written
during this run with `POST /api/daemon/tasks/{taskId}/attachments` (multipart; the task must be running), then
completes the task; the issue context attaches them to the agent's result comment in the same transaction that writes
it. A file that cannot be uploaded is named in the result text. A failed run attaches nothing (its staged files are
swept). The daemon treats the folder as untrusted too: file names become `SafeFileNames` (letters, digits, `._-`, no
reserved Windows names, at most 100 characters), a link left by the agent in place of `attachments`, an attachment
folder or a file is removed instead of followed, and links, folders and other special files in `outputs/` are never
uploaded (an agent told by a file to hand over `~/.ssh/id_rsa` cannot do it with a link). The mock provider lists the
files it can read in its answer and, with `[mock:attach]` in the issue or a comment, writes `outputs/mock-report.md`.

### Frontend (step 3)

```bash
pnpm -C frontend install
pnpm -C frontend dev        # http://localhost:5173, proxies /api to the backend on :8080
pnpm -C frontend typecheck && pnpm -C frontend lint && pnpm -C frontend test && pnpm -C frontend build
```

Start the backend and `docker compose up -d` first. Open http://localhost:5173, enter an email, read the
code in Mailpit (http://localhost:8025) and type it in.

The look follows Jira (Atlassian Design System): the palette, typography and shapes are defined once as CSS
variables ("tokens") in `frontend/src/index.css` and described in `PLAN.md` ("Giao diện (UI)"). Components use
token classes only; a test fails if a component contains a raw colour or a default Tailwind palette class.

Layout of `frontend/src`: `app/` (router, providers), `features/<feature>/` (`api.ts`, `schemas.ts`,
`components/`, `pages/`), `shared/api/` (fetch client with CSRF header and zod parsing), `shared/ui/`
(shadcn/ui components). Every API response is parsed with a zod schema; type assertions (`as T`) and `any`
are lint errors outside the generated `shared/ui` files.

## Architecture

Orchestragent is a **modular monolith**: one Spring Boot application, split into bounded contexts that talk only
through small public modules (`*-contract`). The rules are enforced by Gradle dependencies, by ArchUnit tests and by a
test that checks no SQL crosses a schema. Why this shape, and how to split it into services later, is in
[docs/architecture-report.md](docs/architecture-report.md).

**Context map.** An arrow means "uses the contract of". `platform` (security, errors, events, SSE) is shared
infrastructure.

```mermaid
flowchart LR
    identity["identity<br/>users, login codes, API tokens"]
    workspace["workspace<br/>workspaces, members, invitations"]
    issue["issue<br/>issues, comments, review gate"]
    agent["agent<br/>agents, runtimes, tasks, usage"]
    inbox["inbox<br/>notifications"]

    workspace --> identity
    issue --> identity
    issue --> workspace
    issue --> agent
    agent --> identity
    agent --> workspace
    agent --> issue
    inbox --> identity
    inbox --> workspace
    inbox --> issue
    inbox --> agent
```

`issue` and `agent` use each other, but for different things: `issue` asks `agent` whether an agent may be assigned
(`AgentDirectory`, synchronous) and `agent` asks `issue` for the issue behind a task (`IssueDirectory`); everything
else travels as integration events, delivered after the commit with the Spring Modulith event publication registry
(transactional outbox) and handled by idempotent listeners.

**Life of a task.**

```mermaid
sequenceDiagram
    actor P as Person
    participant W as Web app
    participant S as Server
    participant D as Daemon
    participant A as AI tool (provider)

    P->>W: assign issue to agent
    W->>S: PUT /issues/{id}/assignee
    S-->>S: IssueAssigneeChanged, then TaskPlanner queues a task
    D->>S: POST /api/daemon/tasks/claim (every 3 s)
    S-->>D: task, agent, issue, comments (state: dispatched)
    D->>S: POST /tasks/{id}/start (state: running, issue: in progress)
    D->>A: run in the task folder, prompt on stdin
    loop while running
        A-->>D: output lines
        D->>S: POST /tasks/{id}/messages (batches)
        S-->>W: SSE task.message, the live log grows
    end
    D->>S: POST /tasks/{id}/complete (result, tokens, cost)
    S-->>S: result becomes an agent comment, issue awaits review
    S-->>W: SSE, plus a notification for the creator
    alt the person is happy
        P->>W: Status: Done
    else the person wants more
        P->>W: comment
        W->>S: POST /issues/{id}/comments
        S-->>S: new task (resumes the same session and folder)
    end
```

## Adding a provider

A provider is how the daemon runs one AI tool. Adding one means adding a module; the daemon itself does not change.

1. Create `daemon/daemon-provider-<name>` with `plugins { id("oa.java-library") }` and a dependency on
   `:daemon:daemon-provider-api`. Add it to `settings.gradle.kts` and as `runtimeOnly(project(...))` in
   `daemon/daemon-cli/build.gradle.kts`. Versions of libraries go in `gradle/libs.versions.toml`.
2. Implement `AgentProvider` (package `com.orchestragent.daemon.provider`):
   - `id()`: the short code stored on the runtime (`[a-z0-9][a-z0-9._-]{0,49}`).
   - `detect()`: look for the tool (return empty when it is not installed; never throw).
   - `run(request, listener, cancel)`: do the work, send progress with `listener.onMessage(type, text)`, return a
     `RunResult` (completed with the output, tokens and cost, or failed with a reason). A tool that fails is a
     failed result, not an exception. Return soon after `cancel` fires and kill everything you started. One provider
     object serves several tasks at once, so keep per-run state out of fields.
   - Optional: `configure(settings)` reads your section of `~/.orchestragent/config.json`, and `enabledByDefault()` says
     whether `start` uses it when no `--providers` are given.
3. List the class in `src/main/resources/META-INF/services/com.orchestragent.daemon.provider.AgentProvider`.
4. Test it without the real tool: the mock provider and the fake `claude` of `daemon-provider-claude` are examples
   (a small program started as a real process). Tests never run a real AI tool; a test that does must be switched on
   by an environment variable (`ORCHESTRAGENT_RUN_REAL_CLAUDE=1` is the model).
5. `orchestragent-daemon doctor` lists the new provider, and `start --providers <name>` runs it.

## Demo script

About ten minutes, with the mock provider (no AI model, no cost). Start with `docker compose up -d`.

1. Backend: `JWT_SECRET=<32+ random bytes> DEV_LOGIN_CODE=123456 ./gradlew :backend:app:bootRun --args='--spring.profiles.active=dev'`.
   The log says that seed data was created.
2. Frontend: `pnpm -C frontend dev`, open http://localhost:5173, sign in as `demo@example.com` with the code `123456`.
3. Look around the seeded "Demo" workspace: Issues shows the issues of both projects (filter by project, drag a
   card, switch to the list), Projects lists `WEB` and `API` (create one with your own key, open its board), an issue
   such as `WEB-1` with its comments, Members.
4. Settings > API tokens: create a token and copy it.
5. Daemon: `./gradlew :daemon:daemon-cli:installDist`, then in `daemon/daemon-cli/build/install/orchestragent-daemon/bin`
   run `orchestragent-daemon login --server http://localhost:8080 --token` (paste the token), then
   `orchestragent-daemon start --providers mock`.
6. Runtimes: the computer appears as online. Agents > Create agent ("Mock Writer", pick the runtime).
7. Open "Write the API documentation" (or create an issue) and assign it to the agent. Watch the status go to "In
   progress", the live log fill, the agent's comment appear and the "Awaiting review" label show up.
8. Answer with a comment ("please also say goodbye"): a second run starts in the same folder and resumes the same session,
   and while it works the comments show the agent as typing, with "View log" in a dialog. When you are happy, set the
   Status of the issue to Done yourself (there is no approve button).
9. Inbox shows what happened (with a badge while unread), Usage shows runs, tokens and cost per day and per agent.
10. Put `[mock:fail]` in a comment to see a failed run: the issue gets the "Agent failed" label and a system comment.
11. Settings > Statuses: add a status (name, colour, category), put it where you want it on the board, and delete it
    again (its issues move to a status you choose).

For a run with the real Claude Code, start the daemon with `--providers claude` instead (it costs money; give it a
small issue first).

## Environment variables

| Variable             | Purpose                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| `DB_URL`             | JDBC URL of the Postgres database                                             |
| `DB_USER`            | Database user (also used by Docker Compose to create the user)                |
| `DB_PASSWORD`        | Database password                                                             |
| `JWT_SECRET`         | HS256 signing secret, at least 32 bytes                                       |
| `MAIL_HOST`          | SMTP host (Mailpit in development)                                            |
| `MAIL_PORT`          | SMTP port                                                                     |
| `APP_BASE_URL`       | Public URL of the web app, used in emails                                     |
| `DEV_LOGIN_CODE`     | Fixed login code, accepted only with the `dev` profile                        |
| `STORAGE_ENDPOINT`   | URL of the S3-compatible object storage (default `http://localhost:9000`)     |
| `STORAGE_ACCESS_KEY` | Its access key (also the RustFS root user in Docker Compose)                  |
| `STORAGE_SECRET_KEY` | Its secret key (also the RustFS root password in Docker Compose)              |
| `STORAGE_BUCKET`     | Bucket for uploaded files (default `orchestragent`), created on first upload  |

Other settings are Spring properties (`--name=value`, or the matching environment variable):

| Property                                          | Default | Purpose                                                |
| ------------------------------------------------- | ------- | ------------------------------------------------------ |
| `orchestragent.rate-limit.auth-code.max-requests` | `10`    | Login codes one client address may ask for per window  |
| `orchestragent.rate-limit.auth-code.window`       | `10m`   | Length of that window                                  |
| `orchestragent.dev-seed.enabled`                  | `true`  | `dev` profile only: create the demo user and workspace |

The end-to-end tests read `E2E_BROWSER`, `E2E_SKIP_BUILD` and `E2E_POSTGRES_CONTAINER` (see above).

## Project layout

```
build-logic/   Gradle convention plugins (oa.java-library, oa.spring-library, oa.spring-app, oa.java-app)
backend/       Spring Boot modular monolith: shared-kernel, platform, identity, workspace, issue, agent, inbox, app
daemon/        Java daemon that runs agents locally (protocol, provider SPI, mock and Claude providers, CLI)
frontend/      React + Vite + TypeScript + shadcn/ui
e2e/           Playwright end-to-end test (real browser, backend, database and daemon with the mock provider)
```

Architecture and coding rules: see [AGENTS.md](AGENTS.md). Full plan: see [PLAN.md](PLAN.md).

## Technology decisions

- Spring Boot 4.0.9 and Spring Modulith 2.0.9 (latest 4.0.x / 2.0.x patches at bootstrap time).
- Gradle 9.8.2 with a single version catalog in `gradle/libs.versions.toml`.
