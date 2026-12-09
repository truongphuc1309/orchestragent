# Orchestragent v2: Technical Design

| | |
| --- | --- |
| Status | Draft, waiting for review |
| Date | 2026-12-08 |
| Branch | `rebuild` |
| Business rules | `docs/PRD.md` (features, limits, permissions, workflow). This document does not repeat them; it says how they are built. |
| UI | `docs/UI-SPEC.md` |

**Decided by the human:** Spring Boot built with Maven; Rust daemon/CLI; React + Vite with npm; providers Claude
Code, Codex and Pi, extensible without server or frontend changes; every agent run sandboxed by the daemon; rewrite
from scratch on this branch. Decided on 2026-12-08: **one Maven module packaged by layer** (T3) and the
**repository layout** of section 3, whose structure rules are in `.claude/rules/`. **Everything else in this document is a proposal** until
approved.

## 1. Architecture

```mermaid
flowchart LR
  subgraph Browser
    FE[React SPA]
  end
  subgraph Server
    API[Spring Boot app<br/>REST + SSE]
    PG[(PostgreSQL)]
    S3[(S3: RustFS)]
    MAIL[SMTP / Mailpit]
  end
  subgraph "User's computer"
    D[orchestragent daemon<br/>Rust]
    SB1[[Sandbox: claude]]
    SB2[[Sandbox: codex]]
    SB3[[Sandbox: pi]]
  end
  FE -- session cookie --> API
  API -- SSE --> FE
  API --- PG
  API --- S3
  API --- MAIL
  D -- "HTTPS + API token (oat_...)" --> API
  D --> SB1 & SB2 & SB3
```

- The server is **one Spring Boot app in one Maven module, packaged by layer**: `domain`, `application`,
  `interfaces`, `infrastructure` (decided 2026-12-08). Business areas (identity, workspace, issue, agent, inbox) are
  sub-packages inside a layer; each area still owns a Postgres schema. Layer boundaries are checked by ArchUnit;
  Spring Modulith provides only the event publication registry.
- The daemon only calls out to the server (polling and long-polling). The server never connects to a user's computer.
- The server knows only the generic provider model (section 4.1). Everything specific to an agent CLI (arguments,
  output format, where skills go, credential files) lives in the daemon.

## 2. Stack

| Part | Choice |
| --- | --- |
| Backend | Java 21, Spring Boot 4.0.x, Spring Modulith 2.0.x, Spring Security, Spring Data JPA + `JdbcClient`, Flyway, PostgreSQL 17, Maven (wrapper `mvnw`) |
| File storage | S3 API (RustFS in development, MinIO Java SDK as the client) |
| Backend tests | JUnit 5, AssertJ, MockMvc, Testcontainers, ArchUnit |
| Daemon | Rust stable (edition 2024), `tokio`, `reqwest` (rustls), `serde`/`serde_json`, `clap`, `tracing`, `thiserror`/`anyhow` |
| Daemon tests | `cargo test`, `wiremock` (fake server), fake CLI binary crate `oa-fake-cli` |
| Frontend | React 19, Vite, TypeScript strict, Tailwind + shadcn/ui, TanStack Query, TanStack Router or React Router, zod, dnd-kit, react-markdown |
| Frontend tests | Vitest + Testing Library, MSW as the fake server |
| E2E | Playwright with the `mock` provider |
| Daemon API contract | OpenAPI 3.1 (`contracts/daemon-api.yaml`) as the source of truth; contract tests in Java and Rust |

## 3. Repository layout (decided)

The skeleton folders exist on `rebuild`; the rules for what goes where are in `.claude/rules/`
(`project-structure.md`, `backend-structure.md`, `cli-structure.md`, `frontend-structure.md`).

```
.claude/rules/          structure rules for agents
.github/workflows/      CI
backend/                ONE Maven module (pom.xml, mvnw)
  src/main/java/com/orchestragent/
    domain/ application/ interfaces/ infrastructure/
  src/main/resources/db/migration/<schema>/
cli/                    Rust workspace (Cargo.toml)
  crates/orchestragent/        binary: commands, daemon loop
  crates/oa-protocol/          daemon API types
  crates/oa-provider/          AgentProvider trait + registry
  crates/oa-provider-claude/
  crates/oa-provider-codex/
  crates/oa-provider-pi/
  crates/oa-provider-mock/
  crates/oa-provider-manifest/ providers described by a TOML file
  crates/oa-sandbox/           SandboxDriver trait + drivers
  crates/oa-fake-cli/          test-only binary that pretends to be claude, codex or pi
frontend/               Vite + React (package.json, package-lock.json)
  src/{app,pages,features/<feature>,shared/{api,ui,components,layouts,theme,lib}}/  __tests__/ (mirrors src/)
contracts/              daemon-api.yaml, shared JSON fixtures
e2e/                    Playwright
docs/                   PRD, technical design, UI spec, provider guide
docker-compose.yml      Postgres, Mailpit, RustFS
```

The backend is packaged by layer: `domain` (business rules, plain Java: no Spring, no JPA), `application` (use
cases, ports), `interfaces` (browser REST API, daemon API, event listeners, scheduled jobs: everything that calls
into the application) and `infrastructure` (persistence, security, storage, mail, SSE hub, configuration).
Dependencies point inwards (`interfaces` → `application` → `domain` ← `infrastructure`). Business areas are
sub-packages inside `domain` and `application`; between areas the rule is "own schema, refer by ID, call the other
area's application service or react to its event, never its repository" (`backend-structure.md`). Unlike v1 (four
Gradle modules per context), the areas are not compile-time modules, so splitting one out later costs more. Crates depend on each other in one direction only: providers, the sandbox
and the protocol know nothing of each other; the binary joins them (`cli-structure.md`).

## 4. Agent providers

### 4.1 Generic model (all the server and frontend know)

On `start`, the daemon sends a **capability descriptor** for each runtime:

```json
{
  "provider": "codex",
  "displayName": "Codex",
  "cliVersion": "0.x.y",
  "models": [{"id": "gpt-5.x-codex", "label": "GPT-5.x Codex", "default": true}],
  "allowCustomModel": true,
  "efforts": ["low", "medium", "high", "xhigh"],
  "permissionModes": [
    {"id": "read_only", "label": "Read only"},
    {"id": "workspace_write", "label": "Edit files in the work folder", "default": true},
    {"id": "full_access", "label": "Full access (inside the sandbox)"}
  ],
  "fullAccessAllowed": false,
  "features": {"resume": true, "skills": true, "instructionsFile": "AGENTS.md", "usage": "tokens"},
  "sandbox": {"driver": "bwrap", "network": "open"}
}
```

- The server stores the latest descriptor per runtime and validates agent settings against it (model, effort and
  permission mode must be listed, except a free model when `allowCustomModel`).
- Generic permission levels, mapped by each adapter:

| Generic | Claude Code | Codex | Pi |
| --- | --- | --- | --- |
| `read_only` | `--permission-mode plan` | `--sandbox read-only` | read-only tools only (`--tools read,grep,find,ls`) |
| `workspace_write` | `--permission-mode acceptEdits` | `--sandbox workspace-write` | default tools; the daemon sandbox limits scope |
| `full_access` | `--permission-mode bypassPermissions` | `--sandbox danger-full-access` | default tools |

- `full_access` is enforced in the daemon: unless the local config sets `providers.<id>.allow_full_access = true`,
  the run fails before the CLI starts with `permission_not_allowed`. The server also refuses to save it when the
  descriptor says `fullAccessAllowed: false`, but the daemon check is the one that counts.
- Generic event stream from the daemon: `text`, `thinking` (optional, hidden by default), `tool_call {name,
  input summary}`, `tool_result {ok, summary}`, `error`, `usage {input_tokens, output_tokens, cost_usd?}`,
  `session {id}`. Final result: `{result_text, session_id, usage, outputs[]}`.

### 4.2 Daemon trait

```rust
#[async_trait]
pub trait AgentProvider: Send + Sync {
    fn id(&self) -> &'static str;
    async fn detect(&self, env: &HostEnv) -> Result<Detection>;          // binary, version, signed in
    fn capabilities(&self, detection: &Detection) -> Capabilities;       // descriptor sent to the server
    fn sandbox_needs(&self, detection: &Detection) -> SandboxNeeds;      // credential files, network hosts, env vars
    fn install_context(&self, work: &WorkDir, req: &RunRequest) -> Result<()>; // instructions file, skills
    fn command(&self, req: &RunRequest, work: &WorkDir) -> Result<CommandSpec>; // argv, env, stdin
    fn parser(&self) -> Box<dyn OutputParser>;                           // stdout line -> AgentEvent
}
```

Shared run loop (provider-independent): prepare the work folder → download attachments → `install_context` →
build the sandbox → run `command` → feed stdout through `parser` → send events in batches → collect `outputs/` →
report the result. Cancellation, timeouts and killing the whole process tree (process group, plus cgroup when
available) also belong to the shared loop.

### 4.3 Providers in v2.0

> The flags below are a starting point and **must be verified in the M5 spike** against the real CLI versions; real
> outputs are recorded as fixtures (paths and account details removed).

**Claude Code (`claude`)**
- Run: `claude -p --output-format stream-json --verbose --model <m> --effort <e> --permission-mode <p>
  [--resume <session>] --append-system-prompt <instructions>`; prompt on stdin.
- Skills: `<work>/.claude/skills/<name>/SKILL.md`. Instructions: `CLAUDE.md` in the work folder or the appended prompt.
- Credentials: `~/.claude/` + `~/.claude.json` (OAuth) or `ANTHROPIC_API_KEY`.
- Network hosts: `api.anthropic.com`, `claude.ai` for OAuth refresh, others to confirm.

**Codex (`codex`)**
- Run: `codex exec --json --skip-git-repo-check -C <work> -m <m> -c model_reasoning_effort=<e> --sandbox <s>
  "<prompt>"`; resume: `codex exec resume <thread_id> ...`. JSONL events: `thread.started` (gives `thread_id`),
  `item.*`, `turn.completed` (usage).
- Codex has its own sandbox (Landlock/seccomp on Linux, Seatbelt on macOS); nesting it inside ours: see T2.
- Skills: Codex's project skill folder (path to confirm). Instructions: `AGENTS.md`.
- Credentials: `~/.codex/auth.json` or `CODEX_API_KEY` / `OPENAI_API_KEY`.

**Pi (`pi`, pi-coding-agent)**
- Run: `pi --mode json -p --provider <x> --model <m> --thinking <e> [--session <file>] "<prompt>"` (or
  `--mode rpc` if two-way control is needed).
- Pi has no permission prompts, so the daemon refuses the `none` sandbox driver for Pi unless the extra flag
  `--i-understand-pi-runs-unsandboxed` is given.
- The descriptor lists the provider/model pairs configured on the computer.
- Skills: Pi's project skill folder (path to confirm). Instructions: `AGENTS.md`.
- Credentials: `~/.pi/agent/` (auth, settings) or each model vendor's API key variable.

**Mock (`mock`)**: for tests and E2E; reads markers in the prompt (`[mock:fail]`, `[mock:hang]`, `[mock:attach]`)
as in v1.

### 4.4 Adding a provider

1. **Rust adapter** (for CLIs with a structured output of their own): a crate implementing `AgentProvider`,
   registered in the registry, with a parser tested against real fixtures. No server or frontend change.
2. **TOML manifest** (no rebuild), in `~/.config/orchestragent/providers/<id>.toml`:

```toml
id = "aider"
display_name = "Aider"
binary = "aider"
version_args = ["--version"]
models = [{ id = "sonnet", label = "Sonnet", default = true }]
allow_custom_model = true
efforts = []
permission_modes = [{ id = "workspace_write", label = "Edit files", default = true }]
args = ["--yes-always", "--no-git", "--model", "{model}", "--message", "{prompt}"]
resume = false
instructions_file = "CONVENTIONS.md"
output = "text"            # "text" | "jsonl" (jsonl declares JSON paths for text/usage/session)
[sandbox]
read_paths = ["~/.aider.conf.yml"]
env_passthrough = ["ANTHROPIC_API_KEY"]
network_allow = ["api.anthropic.com"]
```

Placeholders are replaced as **whole separate arguments**, never joined into a shell string. `docs/providers.md`
documents both ways.

## 5. Sandbox

The threat model and the promise are in PRD section 15. Implementation:

### 5.1 Drivers

```rust
pub trait SandboxDriver {
    fn id(&self) -> &'static str;
    fn check(&self) -> Result<DriverReport>;                    // usable on this machine?
    fn spawn(&self, policy: &SandboxPolicy, cmd: &CommandSpec) -> Result<SandboxedChild>;
}
```

| Driver | OS | Mechanism | Priority |
| --- | --- | --- | --- |
| `bwrap` | Linux | bubblewrap: mount/pid/ipc/uts namespaces, `--die-with-parent`, seccomp; limits through cgroup v2 (`systemd-run --user --scope`) when available, otherwise `setrlimit` | P0, default on Linux |
| `seatbelt` | macOS | `sandbox-exec` with a profile generated from the policy (deny by default) | P0, default on macOS |
| `container` | Linux/macOS/Windows | rootless Docker or Podman, user-chosen image with the agent CLI, only the work folder mounted | P1 |
| `none` | any | no confinement, process tree still killed | explicit opt-in only; warned in `doctor` and the UI |

With no usable driver, the daemon fails the task with `sandbox_unavailable`; it never falls back to `none`.

### 5.2 Default policy

- **File system**
  - Task work folder: read-write.
  - `/usr`, `/bin`, `/lib`, parts of `/etc`, the agent CLI's install folder and toolchains (node, python, git):
    read-only.
  - `HOME` inside the sandbox is a per-provider folder (`<data>/homes/<provider>/`), never the real home; CLI
    sessions (for resume) live there.
  - Credential files of **that provider only** (declared in `SandboxNeeds`) are bound one file at a time;
    read-only by default, read-write when the CLI must refresh tokens (T1).
  - Private `/tmp` (tmpfs). No host `/proc`, no real `/home`, no Docker socket, no ssh-agent socket.
- **Environment:** cleared; only an allow-list is kept (`PATH`, `LANG`, `TERM`, plus the provider's declared
  variables). The Orchestragent token never enters the sandbox.
- **Network:** open in P0 (reported in the descriptor). P1 `allowlist`: the sandbox's only route out is an HTTP
  CONNECT proxy inside the daemon that allows the provider's hosts plus configured hosts (npm, crates.io, GitHub...).
- **Resources:** run timeout, memory, process count (default 512), work folder size warning (5 GB); all configurable
  per computer. Defaults for time and memory are in the PRD.
- **End of run:** kill the whole tree (pid namespace / cgroup). Never wait on a pipe a surviving child may hold
  (v1 lesson).
- **Agent outputs:** only regular files directly in `outputs/`, written after the run began, links never followed
  (v1 rule).

`orchestragent sandbox check` runs real escape attempts: read `~/.ssh`, write outside the work folder, leave a
process running after the end, read another provider's credentials. All must fail. The same suite runs in CI on
Linux and macOS.

## 6. Daemon CLI

Commands: `login` (paste a token; stored in the OS keyring, or a 0600 file when there is none), `doctor`, `start`
(foreground), `status`, `providers list`, `sandbox check`. P1: `service install` (`systemd --user` unit or `launchd`
agent).

`start` registers one runtime per available provider in each of the user's workspaces, sends the descriptors, then
polls for tasks. SIGINT/SIGTERM: stop claiming, give the running task a grace period, then cancel it and report
`failed: daemon_stopped`.

Data folder: `~/.local/share/orchestragent` (Linux) / `~/Library/Application Support/orchestragent` (macOS),
overridable with `ORCHESTRAGENT_HOME`. Work folders: `<data>/work/<workspace>/<ISSUE-KEY>/` (only letters, digits
and dashes of the key reach the file system). P1 git worktrees: `git worktree add` on branch `oa/<ISSUE-KEY>`, only
the worktree mounted.

## 7. Daemon API

Everything under `/api/daemon/**` accepts only `Authorization: Bearer oat_...`: no cookies, no CSRF. Every endpoint
checks that the runtime or task belongs to the token owner and that the owner is still a workspace member.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/daemon/me` | Check the token, list workspaces |
| PUT | `/api/daemon/runtimes` | Register or update a runtime (machine, provider, descriptor); idempotent on `machineId + provider + workspace` |
| POST | `/api/daemon/runtimes/heartbeat` | Heartbeat for all runtimes of the machine; renews leases; returns cancel requests |
| POST | `/api/daemon/tasks/claim` | Long-poll up to 25 s; returns the task with issue, comments, attachments, agent settings, skills, teammate names |
| POST | `/api/daemon/tasks/{id}/start` | Report start (idempotent) |
| POST | `/api/daemon/tasks/{id}/events` | Event batches with `seq` to drop repeats |
| POST | `/api/daemon/tasks/{id}/complete` | Final result |
| POST | `/api/daemon/tasks/{id}/fail` | Failure with a code (`cli_not_found`, `sandbox_unavailable`, `permission_not_allowed`, `timeout`, `cancelled`, `daemon_stopped`, `cli_error`) |
| GET | `/api/daemon/tasks/{id}/attachments/{aid}` | Download a file; only while `dispatched`/`running` |
| POST | `/api/daemon/tasks/{id}/attachments` | Upload an output file (multipart); only while `running`; never retried |

The contract is versioned (`X-OA-Protocol: 1`); the server refuses a daemon that is too old with a clear message.

## 8. Server internals

- **Schemas:** `identity` (users, login_codes, api_tokens), `workspace` (workspaces, members, invitations), `issue`
  (projects, statuses, issues, comments, attachments), `agent` (runtimes, runtime_capabilities, agents, skills,
  tasks, task_events), `inbox` (notifications). Flyway location per schema; migration order platform, identity,
  workspace, issue, agent, inbox. No foreign keys or joins across schemas. Never edit a merged migration.
- **IDs:** UUIDv7 generated in the application.
- **Auth:** JWT in the HttpOnly cookie `oa_session`, CSRF double-submit cookie; a separate filter chain for the
  daemon API. API tokens stored as hashes.
- **Events:** integration events through the Spring Modulith event publication registry (transactional outbox);
  listeners idempotent by source event ID.
- **Tasks:** states `queued, dispatched, running, completed, failed, cancelled`; partial unique index for one queued
  task per (issue, agent); claim is one SQL statement with `FOR UPDATE SKIP LOCKED` that picks the oldest queued task
  per issue behind a Postgres advisory lock; lease 60 s; a scheduled job requeues expired leases and fails running
  tasks of offline runtimes; `chain_depth` for mention chains.
- **Board order:** float `position` computed by the server from `{aboveId, belowId}`; a column is renumbered when
  neighbours get too close; a stale drop is `409 issue.stale_move`.
- **Realtime:** `GET /api/workspaces/{id}/events` (SSE); events name what changed and the client refetches; a real
  `heartbeat` event; the client treats 60 s of silence as a dead connection.
- **Errors:** RFC 7807 `ProblemDetail` from one `@RestControllerAdvice`; outsiders get 404.
- **Files:** objects `issue/attachments/{issueId}/{attachmentId}`, `identity/avatars/...`, `agent/avatars/...`;
  downloads `application/octet-stream` + `Content-Disposition: attachment` + `nosniff` + CSP sandbox + `no-store`;
  a scheduled sweeper deletes stale drafts.

## 9. Non-functional

- **Security:** never log login codes, tokens, `Authorization` headers or CLI credential contents. Changes to
  authentication, API tokens, the daemon API and the sandbox need human review.
- **Performance:** a 500-issue board loads under 1 s on a dev machine; daemon events reach the browser within 1 s;
  an idle daemon uses under 30 MB of RAM.
- **Reliability:** every retryable daemon call is idempotent.
- **Distribution:** daemon binaries for `x86_64`/`aarch64` Linux (musl) and macOS, built in CI, with checksums;
  P1 signed macOS binaries.
- **Observability:** `/actuator/health`; JSON logs in production; daemon logs through `tracing`, `--log-format json`,
  rotated files in `<data>/logs`.
- **Frontend:** every response parsed with zod (no `as`, no `any` outside `shared/ui`); colours only as tokens in
  `index.css` (a test forbids raw colours); query keys include the workspace ID.

## 10. Testing

- Tests never call a real agent CLI. The **fake CLI** (the test-only crate `oa-fake-cli`, one binary that
  pretends to be any provider) replays real fixtures and scenarios (`hang`, `crash`, `huge-output`, `spawn-orphan`). Real-CLI tests run only
  with `ORCHESTRAGENT_RUN_REAL_<PROVIDER>=1`, and only after asking the user (they cost money).
- Sandbox tests run for real on Linux (bwrap) and macOS (seatbelt) in CI; a machine without the driver skips them
  with a stated reason, never a silent pass.
- Daemon API contract: JSON fixtures in `contracts/` are read by Java tests (controller serialisation) and Rust tests
  (`oa-protocol`).
- Every important rule needs proof that its test can fail: break the rule, see the test fail, restore (v1 practice).
  Report something as tested only when the command was run.
- E2E: sign in → workspace → agent (mock provider) → assign → live log → answer comment → reply comment → resume →
  move to Done.

## 11. Milestones

Each milestone ends with a passing build and tests, a manual check in the real app when it has UI or runtime
behaviour, and updated docs. AI agents do not commit; the human reviews and commits after each milestone.

| Milestone | Content | Proof |
| --- | --- | --- |
| M0 | Maven skeleton, Cargo workspace, Vite with npm, docker-compose, CI | `./mvnw verify`, `cargo test`, `npm test` pass on the empty skeleton |
| M1 | Platform + identity: ProblemDetail, security, email-code login, API tokens, profile, S3 | Sign in from the browser, create a token |
| M2 | Workspaces, members, invitations; frontend shell (layout, sidebar, tokens, logo) | Invite a second user, change roles |
| M3 | Projects, statuses, issues, board/list, markdown comments, SSE | Two tabs see each other's changes live |
| M4 | Daemon API + task queue + `contracts/daemon-api.yaml` + minimal Rust daemon with the mock provider (`login`, `start`), `none` sandbox in tests only | Assign to a mock agent, watch the log, get the answer comment |
| M5 | Spike with the 3 real CLIs: record fixtures, confirm flags, resume, skill folders, credential files, network hosts (ask first) | `docs/providers-findings.md` + fixtures |
| M6 | Sandbox: `bwrap`, `seatbelt`, `sandbox check`, default policy; unconfined runs refused | Every escape attempt fails |
| M7 | Providers `claude`, `codex`, `pi` + capability descriptors + dynamic agent form | The 3 providers pass with fake CLIs; one real run each (asked first) |
| M8 | Full agents: picture, skills, permission levels, the `full_access` rule, resume on comment, `@` mentions, loop guard | Comment → resume on all 3 providers |
| M9 | Attachments (people and agents), inbox, usage | An agent receives files and returns `outputs/` |
| M10 | Polish: rate limits, dev seed data, E2E, `doctor`, docs, binary release | E2E passes; the binary runs on a clean machine |
| M11 (P1) | Network allow-list proxy, container driver, git worktrees per project, parallel runs, systemd/launchd service, live workspace join | |

## 12. Technical open questions and risks

- **T1. CLI credentials in the sandbox:** CLIs may rewrite their credential files when refreshing tokens. Read-only
  binds can break refresh; read-write lets an agent alter that provider's credentials. Proposal: read-write, one file
  at a time, that provider only; recommend API keys for long-running computers. Confirm in M5. (Business side: PRD
  Q4.)
- **T2. Nested sandboxes with Codex:** Codex's Landlock/seccomp sandbox may not work inside bwrap (kernel
  dependent), and Seatbelt inside Seatbelt may be refused on macOS. Proposal: when the daemon sandbox is on, run
  Codex with `--sandbox danger-full-access` for `full_access`, and keep Codex's own sandbox for
  `read_only`/`workspace_write` if M5 shows nesting works.
- **T3. One Maven module or several:** decided 2026-12-08: one module, packages by layer (`domain`,
  `application`, `interfaces`, `infrastructure`), layer rules checked by ArchUnit.
- **T4. v1 code:** decided: deleted from `rebuild` on 2026-12-08; read it with `git show main:<path>`.
- **R1. CLI output formats change between versions.** Parsers skip unknown event kinds; fixtures per CLI version;
  `doctor` warns about untested versions.
- **R2. A rewrite takes long to reach parity.** The milestone order puts the agent loop (M4) early.

## 13. v1 lessons to keep

- The claim SQL picks the oldest task per issue and takes an advisory lock first; otherwise two daemons can take two
  tasks of one issue.
- A skill name is a folder name on the user's computer: validate it in the domain, a DB CHECK, the daemon and the
  frontend; the daemon removes only skill folders that carry its own marker file.
- Attachment file names are labels, never paths; links in agent folders are never followed.
- Markdown: no `rehype-raw`, never pass a custom `urlTransform`, images become links.
- Every element with `overflow-auto` also needs `relative` (otherwise `sr-only` text makes the page scroll sideways).
- dnd-kit: the card's keyboard listener must only react to events whose target is the card itself, or typing a space
  in the title field starts a drag.
- In-memory fakes keep object identity: validate first, then change.
- Never wait on a pipe that a surviving child may hold; kill the whole process tree.
- Async event listeners run after commit on their own thread: tests wait with Awaitility.
