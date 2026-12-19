# Orchestragent v2: Technical Design

| | |
| --- | --- |
| Status | Draft, waiting for review |
| Date | 2026-12-08, sign-in and sessions revised 2026-12-13 |
| Branch | `rebuild` |
| Business rules | `docs/PRD.md` (features, limits, permissions, workflow). This document does not repeat them; it says how they are built. |
| UI | `docs/UI-SPEC.md` |

**Decided by the human:** Spring Boot built with Maven; Rust daemon/CLI; React + Vite with npm; providers Claude
Code, Codex and Pi, extensible without server or frontend changes; every agent run sandboxed by the daemon; rewrite
from scratch on this branch. Decided on 2026-12-08: **one Maven module packaged by layer** (T3) and the
**repository layout** of section 3, whose structure rules are in `.claude/rules/`. Decided on 2026-12-13 (OpenSpec change
`google-sign-in`): **Google-only sign-in, the access/refresh token model with a Redis revocation list, and the
device-authorization login of the CLI** (sections 6, 7, 8.1). **Everything else in this document is a proposal** until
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
    RD[(Redis: revocation list,<br/>device requests, rate limits)]
  end
  G[Google OpenID Connect]
  subgraph "User's computer"
    D[orchestragent daemon<br/>Rust]
    SB1[[Sandbox: claude]]
    SB2[[Sandbox: codex]]
    SB3[[Sandbox: pi]]
  end
  FE -- "cookies oa_access / oa_refresh" --> API
  FE -. sign-in redirect .-> G
  API -- code exchange --> G
  API --- RD
  API -- SSE --> FE
  API --- PG
  API --- S3
  API --- MAIL
  D -- "HTTPS + Bearer access token (JWT)" --> API
  D --> SB1 & SB2 & SB3
```

- The server is **one Spring Boot app in one Maven module, packaged by layer**: `domain`, `application`,
  `presentation`, `infrastructure` (decided 2026-12-08). Business areas (identity, workspace, issue, agent, inbox) are
  sub-packages inside a layer; each area still owns a Postgres schema. Layer boundaries are checked by ArchUnit;
  Spring Modulith provides only the event publication registry.
- The daemon only calls out to the server (polling and long-polling). The server never connects to a user's computer.
- The server knows only the generic provider model (section 4.1). Everything specific to an agent CLI (arguments,
  output format, where skills go, credential files) lives in the daemon.

## 2. Stack

| Part | Choice |
| --- | --- |
| Backend | Java 21, Spring Boot 4.0.x, Spring Modulith 2.0.x, Spring Security, Spring Data JPA (native `INSERT ... ON CONFLICT` for writes that race), Flyway, PostgreSQL 17, Maven (wrapper `mvnw`) |
| Sign-in and sessions | Spring Security OAuth2 client (Google OpenID Connect), JWT access and refresh tokens (Nimbus JOSE, HS256) |
| Key-value store | Redis, no persistence: token revocation list, CLI device requests, rate limits (Spring Data Redis, Lettuce) |
| File storage | S3 API (RustFS in development, MinIO Java SDK as the client) |
| Backend tests | JUnit 5, AssertJ, MockMvc, Testcontainers (Postgres, Redis, RustFS, `navikt/mock-oauth2-server` as a fake Google), ArchUnit |
| Daemon | Rust stable (edition 2024), `tokio`, `reqwest` (rustls), `serde`/`serde_json`, `clap`, `tracing`, `thiserror`/`anyhow`, `keyring` (OS keyring) |
| Daemon tests | `cargo test`, `wiremock` (fake server), fake CLI binary crate `oa_fake_cli` |
| Frontend | React 19, Vite, TypeScript strict, Tailwind + shadcn/ui, TanStack Query, TanStack Router or React Router, zod, dnd-kit, react-markdown |
| Frontend tests | Vitest + Testing Library, MSW as the fake server |
| E2E | Playwright with the `mock` provider and the fake Google (`mock-oauth2-server`) |
| Daemon API contract | OpenAPI 3.1 (`contracts/daemon-api.yaml`) as the source of truth; contract tests in Java and Rust |

## 3. Repository layout (decided)

The skeleton folders exist on `rebuild`; the rules for what goes where are in `.claude/rules/`
(`project-structure.md`, `backend-structure.md`, `cli-structure.md`, `frontend-structure.md`).

```
.claude/rules/          structure rules for agents
.github/workflows/      CI
backend/                ONE Maven module (pom.xml, mvnw)
  src/main/java/com/orchestragent/
    domain/ application/ presentation/ infrastructure/
  src/main/resources/db/migration/<schema>/
cli/                    Rust workspace (Cargo.toml)
  crates/orchestragent/        binary: commands, daemon loop
  crates/oa_protocol/          daemon API types
  crates/oa_provider/          AgentProvider trait + registry
  crates/oa_provider_claude/
  crates/oa_provider_codex/
  crates/oa_provider_pi/
  crates/oa_provider_mock/
  crates/oa_provider_manifest/ providers described by a TOML file
  crates/oa_sandbox/           SandboxDriver trait + drivers
  crates/oa_fake_cli/          test-only binary that pretends to be claude, codex or pi
frontend/               Vite + React (package.json, package-lock.json)
  src/{app,pages,features/<feature>,shared/{api,ui,components,layouts,theme,lib}}/  __tests__/ (mirrors src/)
contracts/              daemon-api.yaml, shared JSON fixtures
e2e/                    Playwright
docs/                   PRD, technical design, UI spec, provider guide
docker-compose.yml      Postgres, Mailpit, RustFS
```

The backend is packaged by layer: `domain` (business rules and the interfaces between the layers, plain Java: no
Spring, no JPA), `application` (use cases), `presentation` (browser REST API, daemon API, event listeners, scheduled jobs: everything that calls
into the use cases) and `infrastructure` (persistence, security, storage, mail, SSE hub, configuration).
`application`, `presentation` and `infrastructure` each depend on `domain` only and meet through its interfaces
(`domain/<area>/interfaces/`); only `infrastructure/context` creates the application classes. Business areas are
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
  variables). The computer's Orchestragent credentials never enter the sandbox: `<data>/credentials.json` is not
  bound, and there is no session D-Bus (so no Secret Service) and no Keychain access.
- **Network:** open in P0 (reported in the descriptor). P1 `allowlist`: the sandbox's only route out is an HTTP
  CONNECT proxy inside the daemon that allows the provider's hosts plus configured hosts (npm, crates.io, GitHub...).
- **Resources:** run timeout, memory, process count (default 512), work folder size warning (5 GB); all configurable
  per computer. Defaults for time and memory are in the PRD.
- **End of run:** kill the whole tree (pid namespace / cgroup). Never wait on a pipe a surviving child may hold
  (v1 lesson).
- **Agent outputs:** only regular files directly in `outputs/`, written after the run began, links never followed
  (v1 rule).

`orchestragent sandbox check` runs real escape attempts: read `~/.ssh`, write outside the work folder, leave a
process running after the end, read another provider's credentials, read the computer's Orchestragent credentials
(`<data>/credentials.json` and the OS keyring). All must fail. The same suite runs in CI on
Linux and macOS.

## 6. Daemon CLI

Commands: `login`, `logout`, `whoami`, `workspace list|view|members`, `project list|view|create|edit|archive|restore`,
`status list|create|edit|move|delete` (issue statuses), `doctor`, `start` (foreground), `daemon status`, `providers list`,
`sandbox check`.
P1: `service install` (`systemd --user` unit or `launchd` agent).

- **Credentials:** `{accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, email}` per server URL, in the OS
  keyring (service `orchestragent`, account = server URL), or in `<data>/credentials.json` (mode 0600, atomic write)
  when there is no keyring (common over SSH and in WSL2). The machine ID (random UUID, not a secret) is a separate
  file in `<data>`. No token in `config.json`, flags or environment variables.
- **`login`** (OAuth 2.0 device authorization grant, section 8.1): `POST /api/auth/device`; open
  `verificationUriComplete` with `xdg-open`/`open` (skipped without `DISPLAY`/`WAYLAND_DISPLAY` on Linux or under
  SSH); print the link and the code; poll `/api/auth/device/token` at `interval` (+5 s on `slow_down`, backoff on
  network errors) until it expires; send the stored refresh token as `previousRefreshToken`; store the new pair.
- **Refresh:** one in-process mutex refreshes when the access token expires within 60 s, or once after a 401
  `auth.token_expired`; on 409 `auth.refresh_superseded` reload the store and retry; a 401 from refresh means signed
  out (`start` stops claiming, prints "Signed out: run orchestragent login"); a 503 keeps the tokens and retries.
- **`logout`:** `POST /api/auth/token/revoke`, then delete the stored entry even when the server cannot be reached
  (and say so). **`whoami`:** `GET /api/daemon/me`, then print email, name, server, computer and `refreshExpiresAt`.
- **Commands for people and agents** (decided 2026-12-19: web actions get commands area by area; workspaces are view only):
  they call the daemon API with the machine's token, never the browser API, so each needs its own `/api/daemon` endpoint
  over the same use case. `--json` prints one JSON document on standard output; messages and errors go to standard error;
  exit codes 0, 1 (failure), 2 (wrong usage); nothing is asked. Text output drops control and invisible format characters
  from names. An agent inside the sandbox has no machine credentials, so these commands do not work there.
- **Commands inside a workspace** (`project`, `status`) take it from `--workspace <KEY>` or `ORCHESTRAGENT_WORKSPACE` (the option
  wins); without either they exit with 2. There is no stored default, so a command never changes a workspace by surprise.
- **Changes are sent once**, never retried: a repeat could apply twice. When the answer does not come (connection lost, 5xx), the
  command fails, says that the change may have been applied and names the command that shows it.

`start` registers one runtime per available provider in each of the user's workspaces, sends the descriptors, then
polls for tasks. SIGINT/SIGTERM: stop claiming, give the running task a grace period, then cancel it and report
`failed: daemon_stopped`.

Data folder: `~/.local/share/orchestragent` (Linux) / `~/Library/Application Support/orchestragent` (macOS),
overridable with `ORCHESTRAGENT_HOME`. Work folders: `<data>/work/<workspace>/<ISSUE-KEY>/` (only letters, digits
and dashes of the key reach the file system). P1 git worktrees: `git worktree add` on branch `oa/<ISSUE-KEY>`, only
the worktree mounted.

## 7. Daemon API

Everything under `/api/daemon/**` accepts only `Authorization: Bearer <access token>` with `aud=machine` (section
8.1): no cookies, no CSRF. Every endpoint checks that the runtime or task belongs to the token's user and that the
user is still a workspace member.

Sign-in endpoints used by the CLI (no session, no CSRF, no cookies; part of the same contract in `contracts/`):

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/device` | Start a connection request `{machineId, hostname, os, cliVersion}` → `{deviceCode, userCode, verificationUri, verificationUriComplete, expiresIn: 600, interval: 5}` |
| POST | `/api/auth/device/token` | `{deviceCode, previousRefreshToken?}` → the token pair once; else `device.authorization_pending`, `device.slow_down`, `device.access_denied`, `device.expired` |
| POST | `/api/auth/token/refresh` | `{refreshToken}` → a new pair (rotation) |
| POST | `/api/auth/token/revoke` | `{refreshToken}` → revoke the family and forget the computer (`logout`) |

Daemon API:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/daemon/me` | Check the token; account and computer (used by `whoami`) |
| GET | `/api/daemon/workspaces` | The person's workspaces `{id, key, name, role, createdAt}`, last opened first (used by `workspace list`, later by `start`) |
| GET | `/api/daemon/workspaces/{id}/overview` | Counts and owners of one workspace (used by `workspace view`); 404 `workspace.not_found` for outsiders |
| GET | `/api/daemon/workspaces/{id}/members` | Members `{userId, displayName, email, role, joinedAt}`, owners first (used by `workspace members`); 404 `workspace.not_found` for outsiders |
| GET, POST | `/api/daemon/workspaces/{id}/projects` | Every project, active first, then by name `{id, key, name, description, archived, issueCount, createdAt}`; create `{name, key, description?}` |
| PATCH | `/api/daemon/workspaces/{id}/projects/{key}` | `{name?, description?}`; a missing field stays; 409 `project.archived` |
| POST | `/api/daemon/workspaces/{id}/projects/{key}/archive`, `.../restore` | Repeating changes nothing |
| GET, POST | `/api/daemon/workspaces/{id}/statuses` | Every status in order `{id, name, color, category, issueCount}`; create `{name, color, category}` |
| PATCH, DELETE | `/api/daemon/workspaces/{id}/statuses/{statusId}` | Edit `{name?, color?, category?}`; delete; 409 `status.last_in_category`, `status.in_use` while issues have it (only the web app can say where they go) |
| POST | `/api/daemon/workspaces/{id}/statuses/{statusId}/move` | `{direction: up or down}`, one place inside the category; answers every status |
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

- **Schemas:** `identity` (users, machines), `workspace` (workspaces, members, invitations), `issue`
  (projects, statuses, issues, comments, attachments), `agent` (runtimes, runtime_capabilities, agents, skills,
  tasks, task_events), `inbox` (notifications). Flyway location per schema; migration order platform, identity,
  workspace, issue, agent, inbox. No foreign keys or joins across schemas. Never edit a merged migration.
- **IDs:** UUIDv7 generated in the application.
- **Auth:** see 8.1.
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
- **Files:** one port, `IFileStorage` (S3; the bucket is created when a write finds none, a failure is 503
  `storage.unavailable`, the server starts without a store). Objects `issue/attachments/{issueId}/{attachmentId}`,
  `identity/avatars/{userId}/{avatarId}`, `agent/avatars/...`; attachment downloads `application/octet-stream` + `Content-Disposition: attachment` + `nosniff` + CSP sandbox + `no-store`;
  a scheduled sweeper deletes stale drafts.

### 8.1 Sign-in, tokens and revocation

Business rules are in PRD section 5 and 14; the full design and its alternatives are in the OpenSpec change
`google-sign-in` (`design.md`).

- **Google sign-in:** Spring Security `oauth2Login()` (state, nonce, PKCE, ID token checks). No HTTP session: the
  pending authorization request is kept in a signed 10-minute cookie, and the success handler issues the web token
  pair instead of a Spring session. Issuer from `AUTH_OIDC_ISSUER_URI` (default Google, the fake in dev and tests).
  The account key is Google's `sub`; `email_verified` must be true; `AUTH_ALLOWED_DOMAINS` (empty = any) is checked
  at sign-in and at every refresh. `returnTo` must be a same-origin path. Errors go to `/sign-in?error=cancelled|
  unverified_email|domain_not_allowed`. Vite proxies `/oauth2/**` and `/login/oauth2/**` in development.
- **Tokens:** JWT, HS256, key `JWT_SECRET` (the app refuses to start without it), header `kid`. Claims `iss`,
  `sub`, `aud` (`web` | `machine`), `typ` (`access` | `refresh`), `jti` (one per token), `fid` (family, fixed
  from the sign-in or login), `mid` (`machines.id`, machine tokens only), `iat`, `exp`; leeway 30 s. Access 15 minutes;
  refresh 7 days from issue, a new one at every refresh, no maximum. Web: cookies `oa_access` (`Path=/api`) and
  `oa_refresh` (`Path=/api/auth`), HttpOnly, `SameSite=Lax`, `Secure` outside dev; CSRF double-submit cookie on
  writes (the token changes at a Google sign-in only, not at every request). CLI: `Authorization: Bearer` on the daemon API, tokens in the body of `/api/auth/token/*`.
- **Checking a request:** signature, `iss`, `exp`, `aud` and `typ` of the chain (`web` on `/api/**`, `machine`
  on `/api/daemon/**`), then one Redis round trip: `blacklist:<jti>` and `family:<fid>` must be absent. Expired →
  401 `auth.token_expired`; anything else → 401 `auth.unauthenticated`; Redis down → 503 `auth.unavailable`. SSE
  streams are closed when their access token expires.
- **Refresh and rotation:** web `POST /api/auth/refresh` (cookie, CSRF), CLI `POST /api/auth/token/refresh`.
  `SET blacklist:<jti> "rotated:<now>" NX` decides which request rotates; a second request within 10 s gets 409
  `auth.refresh_superseded` and retries; later, a replayed refresh token revokes `family:<fid>`. The user must still
  exist and pass the domain check; a computer must still have its `machines` row (updates `last_seen_at`).
- **Revocation:** web sign-out blacklists both `jti`; replay, `logout`, disconnect (`DELETE /api/me/machines/{id}`)
  and a new login on the same `(user, machine_id)` revoke the family (and the last three delete or replace the
  `machines` row). No "sign out everywhere" in v2.0.
- **Device flow (CLI login):** state in Redis: `device:<sha256(deviceCode)>` and `usercode:<sha256(userCode)>`,
  TTL 10 minutes. Browser endpoints `GET /api/auth/device/{userCode}`, `POST .../approve`, `POST .../deny` need a
  web session; approve, deny and the single-use exchange are Lua scripts. The exchange upserts `machines` with a new
  `fid` in one transaction and revokes the old one, plus `previousRefreshToken` (same `sub` only). Codes: 8 letters
  from `BCDFGHJKLMNPQRSTVWXZ`, shown `XXXX-XXXX`, case and dashes ignored.
- **Storage:** Postgres `identity.users` (`google_subject` unique, email not unique; profile columns in 8.2) and `identity.machines`
  (`user_id`, `machine_id`, hostname, os, cli_version, `fid` unique, connected_at, last_seen_at; unique
  `(user_id, machine_id)`); every table also has `created_at`, `created_by`, `updated_at`, `updated_by` (user ID or
  `system`). Redis keys `blacklist:<jti>` (TTL = time left on the token), `family:<fid>` (7 days),
  device keys (10 minutes), `ratelimit:<rule>:<key>`. **Redis has no persistence** (decided): after a restart,
  signed-out web sessions can refresh again until they expire; computers stay protected by the `machines` check.
- **Rate limits (Redis, fail closed):** `POST /api/auth/device` 20 per hour per IP; wrong connection codes 10 per hour
  per account; device polling 1 per `interval`; refresh 300 per hour per IP.

### 8.2 Profile and pictures

Business rules are in PRD section 5; the full design is in the OpenSpec change `user-profile` (`design.md`).

- **Columns** of `identity.users` (migration V3): `bio` (at most 500), `avatar_id` and `avatar_type` (both or neither).
  Three writers, each with its own columns: sign-in (`email` only on an existing account), profile (`display_name`,
  `bio`), picture (`avatar_*`, row locked first, returns the previous picture so its file can be deleted).
- **Endpoints:** `GET` / `PATCH /api/me` (`displayName`, `bio`), `PUT` (multipart part `file`) / `DELETE /api/me/avatar`,
  all answering the profile; `GET /api/users/{userId}/avatar/{avatarId}` for any signed-in person, current picture only,
  else 404. Picture answers carry the checked type, `nosniff`, a CSP sandbox and a private, immutable cache (a new
  upload has a new ID).
- **Upload:** type decided from the first bytes (PNG, JPEG, WebP), at most 2 MB (`400 avatar.too_large`); the servlet
  refuses files over 10 MB (`413 upload.too_large`). The browser crops to a 512 x 512 PNG; the server does not decode
  pictures and does not trust the browser's checks.

### 8.3 Workspaces, members and invitations

Business rules are in PRD sections 3 and 6; the full design is in the OpenSpec change `workspaces-and-shell`
(`design.md`).

- **Tables** (schema `workspace`, migration V1): `workspaces` (`key` 2 to 10 letters A to Z stored upper case and
  unique, `name` 1 to 100, `avatar_id`/`avatar_type`), `members` (primary key `(workspace_id, user_id)`, `role`
  owner/admin/member, `joined_at`, `last_opened_at`), `invitations` (`email` lower case, `role` admin/member,
  `invited_by`, `sent_at`, `expires_at`, `state` pending/accepted/revoked; partial unique index on
  `(workspace_id, email)` where pending). "Expired" is not stored: pending and past `expires_at`.
- **Access check:** `IWorkspaceAccess.require(workspaceId, userId)` on every workspace request, one primary-key read, no
  cache; a missing workspace and a non-member both answer 404 `workspace.not_found`. Later areas call it too.
- **Concurrency:** role change, removal and leaving lock the workspace row (`FOR UPDATE`) before checking the owners, so
  the last owner cannot be lost to two parallel requests.
- **Who may manage whom:** `MemberPolicy` (domain) is the truth; `features/workspace/permissions.ts` mirrors it by hand.
- **Mail:** invitations are saved with an `InvitationSent` event in the same transaction (Modulith outbox); a listener
  sends the email through `JavaMailSender` and skips invitations no longer pending or sent again since; a job resubmits
  failed publications every minute (not those still running, or a slow mail server gets one email several times).
  Variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`,
  `SMTP_STARTTLS`, `MAIL_FROM`; Mailpit (`localhost:1025`, UI on 8025) in development, tests and E2E.
- **Limit:** 50 invitation emails per workspace per 24 hours, Redis fixed window (`ratelimit:invitation.sent:<ws>`);
  Redis down is 503 and nothing is saved.
- **Endpoints** (browser session):

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/api/workspaces` | The caller's workspaces (last opened first) / create `{name, key}` |
| PATCH | `/api/workspaces/{id}` | Rename (owners, admins) |
| PUT, DELETE | `/api/workspaces/{id}/avatar` | Workspace picture (multipart part `file`) |
| GET | `/api/workspaces/{id}/avatar/{avatarId}` | The picture, members only |
| POST | `/api/workspaces/{id}/opened` | Remember the last opened workspace |
| GET | `/api/workspaces/{id}/overview` | Counts for the Information page |
| GET | `/api/workspaces/{id}/members` | Members with name, email, picture |
| PATCH, DELETE | `/api/workspaces/{id}/members/{userId}` | Change role `{role}` / remove |
| POST | `/api/workspaces/{id}/leave` | Leave |
| GET, POST | `/api/workspaces/{id}/invitations` | Pending invitations / invite `{invitations: [{email, role}]}` |
| POST | `/api/workspaces/{id}/invitations/{invitationId}/resend` | Send again, 7 days again |
| DELETE | `/api/workspaces/{id}/invitations/{invitationId}` | Revoke |
| GET | `/api/me/invitations` | Valid invitations for the caller's email (onboarding) |
| GET, POST | `/api/invitations/{id}`, `/api/invitations/{id}/accept` | Invitation page state / join |

### 8.4 Issues

Business rules are in PRD section 8; the full design is in the OpenSpec change `issues` (`design.md`).

- **Tables** (schema `issue`, migration V2): `issues` (`key` such as `WEB-12`, unique per workspace; composite foreign key to
  `(workspace_id, id)` of `statuses`, no cascade; `assignee_user_id` null = nobody) and `issue_events` (`kind` status or assignee,
  actor, `source` web or cli, status names as text, people as IDs). Numbers come from `projects.next_issue_number`, which only
  grows; it is changed by one `UPDATE ... RETURNING` and not mapped in JPA, like the description of an issue (read on its own page only).
- **Concurrency:** a change locks the project (`FOR SHARE`, against archiving) and then the issue (`FOR UPDATE`) before it reads
  them. Deleting a status locks its row, moves its issues and writes their events in one statement; an issue written in that
  status afterwards fails on the foreign key and answers `status.not_found`.
- **Who may delete:** `IssuePolicy` (domain) is the truth; `features/issue/permissions.ts` mirrors it by hand.
- **Endpoints** (browser session):

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/workspaces/{id}/issues` | `{issues, more}`, newest update first, at most 500; filters `mine`, `project` (key), `status`, `assignee` (ID or `none`), `priority`, repeatable; archived projects only when named |
| POST | `/api/workspaces/{id}/issues` | `{project, title, description?, statusId?, priority?, assigneeId?}` |
| GET | `/api/workspaces/{id}/issues/{key}` | `{issue, description, events}` |
| PATCH, DELETE | `/api/workspaces/{id}/issues/{key}` | Change given fields (`assigneeId: null` unassigns) / delete; 409 `project.archived` |
| DELETE | `/api/workspaces/{id}/statuses/{statusId}?moveIssuesTo=` | 409 `status.in_use` without a target while issues have it |

## 9. Non-functional

- **Security:** never log tokens, connection codes, `Authorization` headers, cookies or CLI credential contents; the
  server keeps no copy of a token (only `jti`, `fid` and hashes). Changes to authentication, tokens, the daemon API
  and the sandbox need human review.
- **Availability:** when Redis cannot be reached, every authenticated request and every refresh answers 503
  `auth.unavailable` (fail closed); clients keep their tokens and retry.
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

- Tests never call a real agent CLI. The **fake CLI** (the test-only crate `oa_fake_cli`, one binary that
  pretends to be any provider) replays real fixtures and scenarios (`hang`, `crash`, `huge-output`, `spawn-orphan`). Real-CLI tests run only
  with `ORCHESTRAGENT_RUN_REAL_<PROVIDER>=1`, and only after asking the user (they cost money).
- Sandbox tests run for real on Linux (bwrap) and macOS (seatbelt) in CI; a machine without the driver skips them
  with a stated reason, never a silent pass.
- Daemon API contract: JSON fixtures in `contracts/` are read by Java tests (controller serialisation) and Rust tests
  (`oa_protocol`).
- Every important rule needs proof that its test can fail: break the rule, see the test fail, restore (v1 practice).
  Report something as tested only when the command was run.
- Sign-in tests use the fake Google (`mock-oauth2-server`) and never call Google. At least one integration test stops
  the Redis container and checks the 503 path.
- E2E: sign in (fake Google) → workspace → agent (mock provider) → assign → live log → answer comment → reply comment → resume →
  move to Done.

## 11. Milestones

Each milestone ends with a passing build and tests, a manual check in the real app when it has UI or runtime
behaviour, and updated docs. AI agents do not commit; the human reviews and commits after each milestone.

| Milestone | Content | Proof |
| --- | --- | --- |
| M0 | Maven skeleton, Cargo workspace, Vite with npm, docker-compose (Postgres, Mailpit, RustFS, Redis, fake Google), CI | `./mvnw verify`, `cargo test`, `npm test` pass on the empty skeleton |
| M1 | Platform + identity: ProblemDetail, security, Google sign-in, access/refresh tokens and revocation, profile, S3 | Sign in from the browser through the fake Google; sign out; refresh after 15 minutes |
| M2 | Workspaces, members, invitations; frontend shell (layout, sidebar, tokens, logo) | Invite a second user, change roles |
| M3 | Projects, statuses, issues, board/list, markdown comments, SSE | Two tabs see each other's changes live |
| M4 | Daemon API + task queue + `contracts/daemon-api.yaml` + minimal Rust daemon with the mock provider (`login` by device flow, `logout`, `whoami`, `start`), the `machines` list, `none` sandbox in tests only | Assign to a mock agent, watch the log, get the answer comment |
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
  `application`, `presentation`, `infrastructure`), layer rules checked by ArchUnit.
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
