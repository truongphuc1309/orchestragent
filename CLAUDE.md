@AGENTS.md

# Project state and decisions

Working notes for the next session. `AGENTS.md` has the rules, `PLAN.md` the plan (it is gitignored: it lives on
disk only), `README.md` the user-facing description. This file records where the work stands and the decisions
that the code alone does not explain.

## v2 rebuild: current state (read first)

- **2026-12-07/08:** the user decided to rebuild the app from scratch: Spring Boot + **Maven** backend, **Rust**
  daemon/CLI, React + Vite + **npm** frontend; same repo, branch `rebuild` (created from `main` at `306167d`). The
  rules are in the "v2 rebuild" section of `AGENTS.md`. Everything below this section describes **v1** (only on
  `main`: on 2026-12-08 the user had every v1 file and config deleted from `rebuild`, keeping only `AGENTS.md`,
  `CLAUDE.md` and the three docs; read v1 with `git show main:<path>`): use it as reference and as the source of business rules, not as the target design.
- Also decided by the user: providers **Claude Code, Codex, Pi**, easy to extend with new agent CLIs; the daemon
  **sandboxes** every run; the PRD is a **business document in English**.
- Written so far (uncommitted on `rebuild`): `docs/PRD.md` (draft 2, English, every v1 feature and business decision
  plus v2 additions, 8 open questions Q1–Q8 still unanswered), `docs/TECHNICAL-DESIGN.md` (English, technical only,
  no business rules: architecture, stack, repo layout, provider model and trait, sandbox drivers and policy, daemon
  CLI and API, server internals, testing, milestones M0–M11, technical questions T1–T4; a proposal except the
  decided items at its top),
  `docs/UI-SPEC.md` (English brief for Claude Design: tokens copied from v1 `index.css`, components, 15 screens,
  delivery order).
- **2026-12-08, decided by the user:** backend is **one Maven module packaged by layer**: `com.orchestragent` holds
  `domain`, `application`, `presentation`, `infrastructure` (`presentation` was `interfaces` until the user renamed it
  on 2026-12-14, with request/response records in `request/` and `response/` sub-packages, one file each; value objects in `domain/<area>/valueobject/` or `domain/shared/valueobject/`, entities in `domain/<area>/entity/`, enums in `<area>/enums/` or `shared/enums/`, business limits and `XxxPolicy` classes in `domain/<area>/policy/`, exceptions in `<area>/exception/` or
  `shared/exception/`, static helpers `XxxUtil` in `domain/shared/util/`; **since 2026-12-14 the layers meet only through domain interfaces**, in `domain/<area>/interfaces/{service,repository,gateway}/`: `service` is implemented by `application`, the other two by `infrastructure`, and only `infrastructure/context` (`IdentityContext`) creates application classes; `gateway` is my addition for what is neither a use case nor stored data), not one package per business area; areas are sub-packages inside a layer and keep
  one schema each; ArchUnit checks the layers, Modulith only gives the event outbox (no `verify()`); the repository layout of `TECHNICAL-DESIGN.md` section 3 is built as empty folders kept
  by `.gitkeep` (47 folders after the switch to layers, no build files yet: those are M0) plus a v2 `.gitignore`; the **structure rules for
  agents live in `.claude/rules/`** (the user chose this over nested `AGENTS.md` files): `project-structure.md`
  (always loaded), `backend-structure.md` (`backend/**`, `contracts/**`), `cli-structure.md` (`cli/**`,
  `contracts/**`), `frontend-structure.md` (`frontend/**`, `e2e/**`). Codex and Pi do not read `.claude/rules/`;
  `AGENTS.md` tells them to. My choices inside those rules (the user may change them): `*Test` unit / `*IT`
  integration (Surefire/Failsafe); crate dependency table (providers, sandbox, protocol independent, the binary
  joins them); test-only crate `oa_fake_cli` instead of `tests/fake_clis`; frontend features import each other only
  through `index.ts`, `@/` alias; frontend feature folders `computer` and `run` (glossary) while server and daemon
  API keep `runtime` and `task`; provider fixtures under `oa_provider_<id>/tests/fixtures/<cli-version>/`.
- **2026-12-15, decided by the user:** CLI crates are named with `_` (`oa_protocol`, was `oa-protocol`), and the eight empty
  crates (`oa_provider*`, `oa_sandbox`, `oa_fake_cli`) were deleted; each comes back with its first real code.
- Not decided yet (proposals in `TECHNICAL-DESIGN.md`, ask before relying on them): OpenAPI file in `contracts/` as
  the daemon API source of truth; sandbox
  drivers `bwrap` (Linux) / `seatbelt` (macOS) / `container` (P1); provider manifests in TOML; generic permission
  levels `read_only`/`workspace_write`/`full_access`; the M0–M11 order.
- Provider CLI flags for Codex and Pi in the drafts were written from memory and are **not verified**; milestone M5
  (a spike with the real CLIs, ask first: it costs money) must confirm them.
- **Environment changed:** the machine is now **Linux** (zsh), not Windows; `java`, `mvn`, `cargo`, `node`, `npm`
  were not on PATH on 2026-12-07 and the user said they will install them. The "Environment (Windows)" section below
  is v1 history.
- **2026-12-08:** `PLAN.md` (Vietnamese, on disk only) was written from the three documents: Steps 0–17 split
  M0–M10, Steps 18–28 are the P1 items of M11; section 2 lists which open question blocks which step and the
  assumption used if it is still open. My proposals inside it (the user may change them): projects managed by admins
  and owners only (PRD section 3; v1 let every member), `members.last_opened_at` for the landing workspace, a system
  comment on status changes (UI-SPEC 6.7, ask first), the first agent form already built from the descriptor in
  Step 8, and the real-CLI spike (Step 9) moved before Step 7 if the user accepts the cost.
- Next step: the user reviews the three documents and `PLAN.md`, answers the open questions, then says "Làm Bước 0
  luôn".

## v2 sign-in: Google only (2026-12-11 to 2026-12-13, OpenSpec change `google-sign-in`)

- Decided by the user in an explore session: sign in **only with Google** (any account; optional `AUTH_ALLOWED_DOMAINS`),
  **no email code**, no hand-made API tokens; web and CLI share one session model: JWT access (15 min) + refresh
  (7 days, renewed and rotated at each use, no maximum), revocation list in **Redis without persistence** (fail closed:
  503); CLI connects with the device authorization flow (`/device` page, Approve always shown), plus `logout` and
  `whoami`; Postgres keeps `users` and `machines` only. "Sign out everywhere" dropped for now. The full design and the
  task list are in `openspec/changes/google-sign-in/`; PRD 5/14/20, TECHNICAL-DESIGN 2/6/7/8.1/9/10/11, UI-SPEC 6.1/
  6.11/6.16 and PLAN.md were updated on 2026-12-13. The Claude Design canvas still shows the old email-code sign-in.
- **Built on 2026-12-13 (authentication and the daemon API need the human's review):** PLAN Step 0
  (Maven, Cargo, npm, E2E skeletons, docker-compose, CI) and the change's groups 2–6 plus the web part of 8.1 and 8.2.
  `tasks.md` shows what is ticked. The user installed `build-essential pkg-config libdbus-1-dev` on 2026-12-13, and group 7 was built
  the same day (`login`, `logout`, `whoami`, credential store, auto-renewal). Open: 3.3 (SSE closed at access expiry:
  no SSE endpoint exists yet), 7.2 (the keyring backend has no test: tests force the file store so they never touch
  the user's keyring), 7.4 (the daemon's signed-out stop needs `start`), 7.6 (needs the sandbox, Step 10), 7.7 (by
  hand: browser login and a daemon running for 30+ minutes need `start`), 8.1 (mock daemon picking a task).
- **Tools installed by me in user space:** JDK 21 in `~/.local/jdk-21`, Rust via rustup (`~/.cargo`, toolchain pinned
  by `cli/rust-toolchain.toml`), Node in `~/.local/node`; `~/.zshrc` sets `JAVA_HOME` and `PATH`. Playwright's
  Chromium is in `~/.cache/ms-playwright` (no Google Chrome on the machine; `E2E_CHROME=1` uses an installed Chrome).
- **Backend choices (mine, may be changed):** Modulith `spring-modulith-starter-jdbc` (event outbox only);
  `users`/`machines` through **Spring Data JPA** (asked by the user on 2026-12-13, after a feature-module restructure
  they tried and dropped: the layer packaging stays): `XxxEntity` + `IXxxJpaRepository` + `XxxRepository` implementing the
  domain repository in `infrastructure/persistence/identity/db`; writes that race stay one native `INSERT ... ON CONFLICT`
  (`@Modifying`), `connect` locks the row first (`@Lock(PESSIMISTIC_WRITE)`), proved by `IdentityRepositoriesIT`
  (removing the lock or the upsert fails it); `DomainException` with an `ErrorKind` that `GlobalExceptionHandler` maps to
  a status; Redis classes (`XxxStore`, `RateLimiterRedis`) in `infrastructure/persistence/identity/cache` and `infrastructure/ratelimit`; OAuth state in an
  HMAC-signed cookie (`oa_oauth2`, key derived from `JWT_SECRET`), no HTTP session anywhere. `oa_access` cookie lives
  7 days on purpose so an expired token still reaches the server and gets `auth.token_expired` (not
  `unauthenticated`).
- **Redis pitfall found by `RedisDownIT`:** a `SET` sent while Redis was paused was applied after the request had
  already answered 503, so the client's retry looked like a replay and signed the person out. `markRotated` is
  therefore a Lua script with a deadline read from Redis `TIME` (`late` → 503, nothing written).
- **Tests:** fake Google is `ghcr.io/navikt/mock-oauth2-server:8.0.1` (Testcontainers and docker-compose); its form
  posts `username` (the subject) and `claims` (JSON). `BrowserClient` sends `X-Forwarded-Host: localhost:5173` so
  the redirect URI matches `APP_BASE_URL` (`server.forward-headers-strategy: native`). Failsafe waits 30 s at the
  end for a lingering non-daemon thread (not found yet). E2E: own ports 18080/15173, database `orchestragent_e2e`,
  Redis database 15, Vite started with `--bypass-lock` (Vite 8 refuses a second dev server of one project otherwise).
- **CLI choices (mine):** `reqwest` 0.13 with rustls (aws-lc-rs built without cmake), `keyring` 4 (v1 API, pure-Rust
  Secret Service), tokio. `ORCHESTRAGENT_CREDENTIAL_STORE=file|keyring` forces a store (tests always `file`);
  `ORCHESTRAGENT_NO_BROWSER=1` skips opening the browser; the server address is `--server` (or
  `ORCHESTRAGENT_SERVER`) and `login` saves it in `config.json`. A refused renewal (401) deletes the stored entry.
  Binary tests run `CARGO_BIN_EXE_orchestragent` against wiremock (one test uses a hand-written TCP server that drops
  a connection). E2E runs the real binary (`e2e/support/cli.ts`).

## v2 profile (2026-12-15, OpenSpec change `user-profile`)

- Decided by the user: page `/profile` after canvas page "9 Profile"; the "Edit avatar" crop dialog is built (the PRD was
  changed for it; v1 had no cropping); the default picture is drawn by the frontend (two letters on a colour), never taken
  from Google; "Delete Account" is drawn but **disabled**, its open questions are in `BACKLOG.md` (gitignored, on disk only).
- **Sign-in changed (needs the human's review):** for an existing account only the email follows Google; the name is the
  person's own after the first sign-in. `SignInServiceTest` and `IdentityRepositoriesIT` expected the old rule and were changed
  on purpose. The guard is the SQL of `IUserJpaRepository.upsert`, not `SignInService`.
- **Three writers of `identity.users`, each with its own columns:** sign-in (email), `updateProfile` (name, about text),
  `replaceAvatar` (locks the row, returns the old picture so its file can be deleted). Never save a whole `User`.
- **Files:** `IFileStorage` (`put`, `read`, `delete`), `infrastructure/storage`. Agent pictures and attachments should reuse it.
  Pitfalls: Maven needs `okhttp-jvm` named (`okhttp` 5 is an empty shell); Tomcat needs `max-swallow-size` or a too large upload
  closes the connection instead of answering 413; the bucket is created when a write answers `NoSuchBucket` (a "bucket
  ready" flag broke every upload after the store was emptied under a running server, found in the browser check).
- **Frontend:** `features/profile`: `crop.ts` is the arithmetic, `cropImage.ts` the canvas (always a 512 x 512 PNG), no library.
  Profile mutations share one `scope`, so they run one after another and an old answer cannot overwrite a new one. The crop
  dialog gives the focus back itself (`returnFocusTo`): it is opened by the file picker, so Radix knows no trigger.
- **E2E** needs `STORAGE_ACCESS_KEY` and `STORAGE_SECRET_KEY` too (bucket `orchestragent-e2e`).
- Run: backend 130 unit + 74 integration tests, frontend 608 tests (90 files), E2E 5 tests; `typecheck`, `lint`, `build` clean.
  Checked with a script in a real Chromium on throwaway services: both themes, 768 px, keyboard only, a JPEG with a phone's
  orientation mark, store stopped. **Not checked:** a real phone photo, a person using the mouse, Firefox, Safari (task 7.2
  stays open for that).
- Open: `/profile` has its own simple header until the workspace shell exists (PLAN Step 3).

## v2 workspaces, members, shell: design decisions (2026-12-17, nothing built yet)

- Decided by the user in an explore session, written into `docs/PRD.md` section 6 and `docs/UI-SPEC.md` 5, 6.2, 6.14, 6.15:
  a workspace has a **key** (2 to 10 letters, unique, never changes) that is **only its address** (`/w/acme`), never an
  issue prefix (issue IDs stay per project, `WEB-12`); no slug. The user-facing word is **Machines** (was "computers"):
  PRD and UI-SPEC were changed everywhere, rule 8 of `project-structure.md` too; the frontend folder `features/computer`,
  the existing UI text ("Computers", "Connect a computer") and the spec `openspec/specs/computer-connection` still use
  the old word. Search and "Create issue" in the top bar are shown but disabled until their features exist.
- My choices written into the PRD (the user said "oke" to updating the docs, not to each rule; ask if unsure):
  invitation email with a link, valid 7 days, resend restarts the 7 days, one pending invitation per address,
  owners invite admins or members and admins only members, **50 invitations per workspace per day (proposal)**,
  onboarding step 2 "Invite people" (skippable), joining several invitations at once, last owner can neither leave nor
  lower their own role, removed members keep their issues/comments/agents and assignments; owners and admins edit the
  workspace name and picture.
- Canvas: page "10 Onboarding" got the invite step and the invitation pages and email; page "11 App shell and members"
  is new (switcher, account menu, collapsed sidebar, phone, loading, workspace not found, every Members state). The
  canvas Machines page still says the daemon is signed in "with a token" (outdated since Google sign-in).
- Decided since: `GET /api/daemon/me` does not return workspaces (the CLI has its own endpoint, see "v2 CLI: viewing
  workspaces"); the landing workspace comes from `members.last_opened_at`.

## v2 workspaces, members, shell: built (2026-12-17, OpenSpec change `workspaces-and-shell`)

- Built: groups 1-10 of `tasks.md` (backend workspace area, invitation email over SMTP, frontend `features/workspace`,
  app shell, settings pages, E2E `workspaces.spec.ts`). Access control (groups 3, 4, 6) needs the human's review.
- My choices (the user may change them): the key is suggested by the frontend only; `AvatarFile` moved to
  `domain/shared/valueobject`; admins resend and revoke only member invitations; an admin cannot lower their own role;
  at most 20 addresses per invite request; `machinesOnline` is 0 until runtimes exist; `FailedPublicationsJob`
  resubmits only failed outbox publications (found by `InvitationSentListenerIT`); `memberCount` added to the invitation
  page API (the design shows "12 members"); the root redirect is `app/layouts/LastWorkspaceRedirect` (the task said
  `RootRedirect`); `ConnectMachineCard` is always shown (no runtimes yet); docker-compose Mailpit is `latest`
  (Testcontainers pins `axllent/mailpit:v1.35.0`); `/profile` and `/computers` redirect into the last workspace.
- **NavItem pitfall found by hand:** collapsed, the link sits inside a Radix `TooltipTrigger asChild` (Slot), and Slot
  joins class names as strings, so NavLink's function `className` was lost (no 32 px square, no current-page mark).
  NavItem now uses one string with `aria-[current=page]:` variants; `NavItem.test` checks the classes when collapsed.
- Run: backend `./mvnw verify` 301 tests, 0 failures; frontend 897 tests (131 files), `typecheck`, `lint`, `build`
  clean (the build warns about one 738 kB chunk); E2E 6 tests passing. 11 frontend break-the-rule checks each failed the
  right test, plus the NavItem one.
- By hand (2026-12-17; jar on 18081 against the dev database, Vite on 15174, Playwright Chromium; a `pg_dump` was taken
  first, outside the repo): workspace V1 ran on the dev database (tables `workspaces`, `members`, `invitations`);
  onboarding with two invitations; the invitation email in Mailpit (subject, link, expiry date); the second person
  joined at 390 px and opened the drawer (Escape closes it); Members, Information, switcher, not-found page; dark theme
  through the top-bar button; the account menu and the role menu with the keyboard only (role changed member to admin);
  the collapsed sidebar kept after a reload. **Not checked:** a real mouse by a person, Firefox and Safari, a real
  mail provider, the workspace picture upload in the browser. Test data left in the dev database: workspace
  "Hand Check" (`HANDMXQQ`) with two users `ana-mxqqwd7l@example.com` (owner) and `lena-...` (admin), one pending
  invitation.

## v2 CLI: viewing workspaces (2026-12-19, OpenSpec change `cli-workspace-view`, archived the same day)

- Decided by the user: actions of the web app get CLI commands so that agents can work with the app more easily, but for
  workspaces the CLI **only views**. Each later area (projects, issues, comments) asks the user which commands it gets.
- Built: `orchestragent workspace list`, `workspace view <KEY>` and `workspace members <KEY>` (asked by the user the same
  day), all with `--json`; daemon API `GET /api/daemon/workspaces`, `/{id}/overview` and `/{id}/members` (**daemon API
  change: needs the human's review**), read only, over the
  use cases the web already had. Authentication is unchanged on purpose: letting `/api/**` take the machine's token was
  rejected, since any program that reads those credentials could then change roles or approve another machine.
- My choices (the user may change them): `members` shows email addresses because the web's Members page shows them to every
  member, `view` shows none; pending invitations are only counted; the CLI finds the key in the person's list, so an unknown key and someone else's workspace give the same message; text output drops control and invisible
  format characters from names, JSON keeps them; exit codes 0 / 1 / 2.
- Shared by later commands: `commands/signed_in.rs` (stored sign-in, GET with three tries; `whoami` uses it),
  `commands/output.rs` (JSON, tables, safe names); a `SessionError::SignedOut` that reaches `main` prints "Not signed in: run orchestragent login".
- These commands act as the person who ran `login`. Agents that the daemon will run in the sandbox have no machine
  credentials: giving a run its own identity is still to be designed (PLAN Steps 7 to 10), never with the person's token
  (comments would carry the person's name and restart the mention chain limit).
- `build/generated-spring-modulith/javadoc.json` is tracked by git although every Maven run rewrites it (found here, not
  changed: restored after the runs).

## v2 projects and statuses (2026-12-19, OpenSpec change `projects-and-statuses`, archived the same day, commit `4d37e0c`)

- Decided by the user: only owners and admins change projects and statuses; agents get **commands that write** here (not only view);
  a command takes its workspace from `--workspace` or `ORCHESTRAGENT_WORKSPACE` (the option wins; neither → exit 2; no stored
  default). They said "oke" to: `orchestragent status` means issue statuses, so the daemon's becomes `daemon status`; no "Lead"
  column (the canvas still shows one); up/down only inside a category; an archived project is read only and keeps its key; name at
  most 80, description 2,000; the CLI deletes without asking.
- **Daemon API changed: needs the human's review** (design D4, D5). A machine's sign-in can now change projects and statuses with the
  role its person has at that moment; members, roles, invitations, the workspace and machines stay out of its reach.
- Pitfalls and reasons: every status change takes a Postgres advisory lock per workspace, then reads (without it three race tests fail);
  the three starting statuses are created on first use, not with the workspace; `workspace` must not import `issue`, so it declares
  `IProjectCounter`; the CLI sends a change once and says "may have been applied" when the answer is lost. `issueCount` is 0 and
  deleting a status never asks where issues go until Step 5; events and live updates come with Step 6.
- Frontend: `ConfirmDialog` and `failureMessage` moved to `shared/` (the workspace feature keeps its own wrapper for the invitation
  limit). `DialogContent` now gives the focus back to what opened it: Radix does that only for a `DialogTrigger`, so every dialog
  opened by state lost the keyboard focus. A dialog opened from a menu still needs `returnFocusTo` (`ProjectFormDialog`).
- **CSRF bug fixed on 2026-12-19 at the user's request (sign-in code: needs the human's review):** `AccessTokenFilter` did not save the
  context, so `SessionManagementFilter` took every request for a new sign-in and replaced the CSRF token; a write sent while reads were
  being answered got 403 now and then. It now saves it in a `RequestAttributeSecurityContextRepository` (this request only, still no
  session); a real Google sign-in still replaces the token. `SessionIT` covers both and a wrong token. Measured in Chromium, 300 writes
  each with three reads beside it: 22 refused before, 0 after.
- Run: backend `verify` 377 tests, CLI 89 tests, frontend 1008 tests (156 files), E2E 7 tests, all passing; 22 break-the-rule edits each failed
  the right test. In Chromium against the dev database (`pg_dump` first, test rows removed after): owner, admin and member, both
  themes, 390 px, creating, archiving and moving with the keyboard. **Not checked:** a person with a mouse, Firefox, Safari, a screen reader,
  the keyring on a real machine.

## v2 issues (2026-12-19, OpenSpec change `issues`, archived the same day, PLAN Step 5 part 1 of 3, **not committed yet**)

- Decided by the user: both **My Issues** (assigned to me or created by me; the landing page `/w/acme/my-issues`) and **All issues**
  (`/w/acme/issues`); activity is recorded from now on, with "from the command line" for CLI changes; an agent or person may move an
  issue to Done from the CLI. Step 5 is three changes: `issues` (this one), then `issue-commands` (daemon API and CLI `issue
  list|view|create|edit`, no `delete`), then `issue-board` (columns, drag and drop, order). Neither of the last two is started.
- **Daemon API changed: needs the human's review.** Deleting a status that has issues answers 409 `status.in_use`; the counts of projects,
  statuses and the workspace overview (open issues) are real now. There is no issue endpoint for machines yet.
- My choices (the user may change them): a list holds at most 500 issues, last updated first; an archived project's issues are read only and
  hidden from My Issues and All issues, but deleting a status still moves them; with several projects the create dialog preselects none
  (an issue cannot move to another project); activity covers status and assignee only; filters are kept per person, workspace and page.
- Backend: an issue's number comes from `projects.next_issue_number`, which only grows (a deleted number is never used again). A change
  locks the project (shared), then the issue; deleting a status locks it before counting. Removing any of these locks fails
  `IssueRepositoryIT`.
- **Jackson 3 pitfall:** a missing `Optional` field of a request record is read as empty, not null, so "not sent" and "take the assignee
  off" looked the same; `EditIssueRequest.assigneeId` is therefore a `JsonNode`.
- Frontend: `issuesQueryKey` lives in `features/workspace` (projects and statuses refresh issues and may not import `features/issue`);
  `homePath(key)` is the only place that knows the landing page. Nothing is shown before the server has it. `CreateIssueContext` is
  set by `WorkspaceLayout`, whose `Shell` owns the one dialog (top bar, page buttons, key C). `ConfirmDialog` takes `returnFocusTo`.
- `shared/components/Markdown`: no `rehype-raw`, no own `urlTransform`, images become links, a dangerous link keeps only its text.
- **Found by hand:** on a touch screen a toast whose link was tapped stays and covers the page it opened; the link now dismisses it.
- Run: backend 268 unit + 160 integration tests, CLI 90, frontend 1225 (184 files), E2E 8, all passing. 25 frontend and 12 backend
  break-the-rule edits each failed the right test. 500 issues on a production build show in about 0.5 s after a reload, 0.4 s inside
  the app; an edit in a row shows in about 0.15 s. By script in a real Chromium on the dev database (`pg_dump` first, test rows removed
  after; V2 stays applied): owner, admin and member, both themes, 390 px with touch, creating with the keyboard only.
  **Not checked:** a person with a mouse, Firefox, Safari, a screen reader.
- Open: the bundle is one 988 kB chunk (292 kB gzip); pages could be loaded lazily.

## v2 frontend foundation and shared components (2026-12-09)

- **UI design source (read before any UI work):** Claude Design canvas "Orchestragent v2 - UI Design",
  https://claude.ai/artifact/19Jc2mzgZyW1gwK7ZynMMM (private; read with the `claude-artifacts` MCP tools, slug `0128cc8a-fc91-4623-8806-fa15ac844a74`).
  Seven pages: 1 Components, 2 Issue detail, 3 My Issues, 4 Agent form, 5 Run log and computers, 6 Sign in/Inbox/Usage,
  7 Settings/Agents/Projects. The canvas wins on looks, `docs/UI-SPEC.md` (section 0) and the PRD on behaviour; tokens
  are copied into `frontend/src/index.css`. The `#page-...` part of the link the user first sent matched no page id.

- Asked by the user: shared components for the whole app from page "1 Components" of the Claude Design canvas
  "Orchestragent v2 - UI Design" (claude.ai artifact `19Jc2mzgZyW1gwK7ZynMMM`, read with the claude-artifacts MCP tools;
  its stylesheet is an asset of the canvas), with shadcn, and a route to view them in the browser.
- **Node 22 LTS was installed by me at the user's request** in `~/.local/node` (official tarball, checksum checked), PATH
  line added to `~/.zshrc`. Shell commands in this harness need `PATH=$HOME/.local/node/bin:$PATH`.
- This is the frontend part of PLAN.md Step 0 plus the `shared/ui` part of Step 1: Vite 8, React 19, TS 6 strict,
  Tailwind 4 (`@tailwindcss/vite`), shadcn (style new-york, aliases in `components.json`: ui → `@/shared/ui`, utils →
  `@/shared/lib/utils`), React Router 8, Vitest 5 + Testing Library, ESLint flat config (no `any`, no `as` outside
  `shared/ui`, import rules of `frontend-structure.md`). **MSW is not set up yet** (no API exists): Step 1 adds it.
- **The design's palette is teal** (`#0b7a75`), not the Jira blue of the first UI-SPEC draft. Decided: follow the design;
  `docs/UI-SPEC.md` section 3 now holds the design's values. Tokens in `src/index.css`: shadcn names plus `*-hover`,
  `*-pressed`, `selected`, nine tones as `bg-<tone>-subtle text-<tone>`, `agent`, `priority-*`, `logo-1..3`,
  `avatar-1..4`, `tooltip`, `scrim`, shadows `raised`/`overlay`, radius sm 3 px / md 4 px, `text-2xs` 11 px, animations
  `agent-pulse`, `typing`, `skeleton`. Dark theme = `.dark` on `<html>`; `index.html` sets it before first paint.
- **shadcn pitfall:** `shadcn add` wrote `import { cn } from "cn"` and installed the unrelated npm package `cn` plus
  `next-themes`. Both were removed and every primitive was rewritten to the design (single quotes, no semicolons).
  After a future `shadcn add`, check the imports and restyle the file.
- `shared/ui`: button (primary, default, subtle, danger, link; 32/24 px; icon sizes; `loading`), input
  (`fieldSize` default/sm/lg; `fieldVariants` shared with the select trigger), textarea, label, select, tabs (underline),
  dialog (sizes default 480 / md 640 / lg 960, `DialogBody`), dropdown-menu, tooltip, sonner (theme passed in from
  `app/`), skeleton, checkbox, radio-group (+ `RadioCard`), separator.
- `shared/components`: Lozenge (+ `tones.ts`), StatusDot, PriorityIcon (+ `priority.ts`), UserAvatar, AgentAvatar
  (running pulse, badge), ActorAvatar / ActorName / ActorChip (`actor.ts` type), ProviderLabel (icon key from the
  daemon, generic fallback: the frontend names no CLI), SandboxBadge, TypingDots, Kbd, CountBadge, Notice, EmptyState;
  `shared/layouts/Logo` with the design's teal logo colours, `public/favicon.svg` the same.
- Issue card, activity bubble, comment and markdown editor appear on the gallery only as **examples built from the shared
  parts** (inside `pages/dev/ComponentsPage.tsx`); the real ones belong to `features/issue` and `features/run` (Steps 5, 6, 8).
- Gallery route `/dev/components` (`app/routes.tsx`, page `pages/dev/ComponentsPage.tsx`) exists only when `import.meta.env.DEV`; checked that the production
  bundle has no "Component sheet" text. `/` is a placeholder page until sign-in exists.
- Guard tests ported from v1: `designTokens.test.ts` and `scrollContainers.test.ts` (the v1 regex missed classes inside
  `cn('...')`; the v2 one reads every class string, found by a break-the-rule check).
- **2026-12-09, decided by the user: `src/` = `app`, `pages`, `features`, `shared`, and tests in `frontend/__tests__/`**
  (a tree mirroring `src/`; not next to the file as first written). `shared/layout` was renamed `shared/layouts`. Layers
  app → pages → features → shared, each checked by `no-restricted-imports` regex patterns in `eslint.config.js` (a page
  never imports `app/` or another page; features never import `pages/`). My choices inside it (the user agreed to the
  sketch): theme context/hook in `shared/theme/` (pages need `useTheme`, and they may not import `app/`), mounting the
  providers in `app/App.tsx`; presentational shell parts in `shared/layouts/`, layouts that join features
  (`WorkspaceLayout`, `RequireAuth`) in `app/layouts/` (not created yet: nothing to put there); `__tests__/setup.ts`,
  `__tests__/support/` (not created yet) and `__tests__/rules/` (the two guard tests) have no `src/` twin. Tests import
  their subject through `@/`. 6 lint break-the-rule probes (page → app, page → page by `../` and by `@/pages`, shared →
  pages, feature → pages and deep feature import, page → deep feature import) each failed with the right message.
- `components.json` alias `hooks` → `@/shared/hooks` (was `@/shared/lib`, which holds only pure helpers without React);
  the folder is created with the first hook.
- `tones.ts`, `priority.ts`, `avatarSizes.ts` moved from `shared/components/` to `shared/constants/`, imported through the
  alias `@constants/*` (asked by the user; alias in `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`). `actor.ts`
  then moved to `shared/types/` (asked by the user), alias `@typings/*` (not `@types/*`: that is the npm scope of type
  packages). The user moved `NotFoundPage` to
  `pages/error/`.
- **2026-12-09, decided by the user: frontend tests are unit tests only, one source file each, no integration
  tests.** Every file of `src/` has its twin in `__tests__/` (47 files, 245 tests; `actor.ts` is a type-only file, so its
  test uses `expectTypeOf` and is checked by `typecheck`). The mocking rule is in `frontend-structure.md` (my choice;
  the user may change it). The old gallery test rendered the real route tree with the real ThemeProvider: replaced by
  separate tests of `routes`, the pages, `App` and `main`. 11 break-the-rule edits in `src/` plus one type edit each
  failed the right test. `index.css` got `@source not '../__tests__'`: Tailwind scanned the test files and put their
  class names into the production CSS (36.66 kB, now 35.29 kB).


## Status

Steps 0 to 15 of `PLAN.md` (step 15: editable statuses per workspace), the Home page removal and the board/list
rework are implemented and **committed by the human**. **Step 16 (agents: picture, model list, effort, permission mode,
skills) is implemented and not committed yet** (waiting for the human's review; it changes the daemon API, so it needs
review: `AgentInfo` gained `effort`, `permissionMode` and `skills`; it adds migration `agent/V3__agent_options.sql` and was
run on the dev database). See "Agents: picture, options, skills (step 16)".

| Step | What | Commit |
| ---- | ---- | ------ |
| 0, 1 | Repo, Gradle, shared kernel, platform | `5f69aa8`, `cca378d` |
| 2 | Email-code login, session cookie, API tokens (needs human review) | `e0afec2` |
| 3 | Frontend skeleton, login page, Jira-style design tokens | `d3fdc0e` |
| 4 | Workspaces, members, invitations, settings pages | `166c25f` |
| 5 | Issues, kanban board (dnd-kit), list, comments | `a2d446f` |
| 6 | Live updates over SSE | `70e393a` |
| 7 | Agents, runtimes, assigning issues to agents | `ffe60a4` |
| 8 | Task queue, daemon API, review gate (needs human review) | `e3f06fa` |
| 9 | Daemon CLI, provider SPI, mock provider | `5a59664` |
| 10 | Claude Code provider | `30e90bc` |
| 11 | Usage page, inbox context and page | `52d0020` |
| 12 | Login rate limit, dev seed data, Playwright E2E, docs | `88090d2` |
| 13 | Projects, per-project issue keys (changes the daemon API: needs human review) | `67afefd` |
| - | Home page removed, My Issues is the landing page | `c311004` |
| 14 | Profile (avatar, name, bio), S3 object storage (RustFS) | `18579b1` |
| - | Board and list rework (tall columns, inline editing) | `3fdd22a` |
| 15 | Editable statuses per workspace (name, colour, category, order), review flag | `394d399` |
| 16 | Agents: picture, Claude model list, effort, permission mode, skills (changes the daemon API) | not committed |

Step 16 run: `./gradlew build` 1184 tests, 0 failures (1 skipped: the real-Claude smoke test), frontend 577 tests (43
files), E2E 1 test passing (it now also picks Effort and Permission, writes a skill by hand and runs the mock daemon
through the changed claim); `typecheck`, `lint`, `build` clean. 18 backend/daemon break-the-rule checks (skill name
shape, skill manage rights, archived agent frozen, 20-skill limit, unique skill name, old picture address still served,
old object kept, archived agent changing its picture, claim without skills, effort not saved, DB name and effort
checks, picture without membership check, bypass always allowed, effort not passed, agent mode ignored, stale skills
never removed, unsafe skill name accepted) each failed the right test; the frontend fork did 11 more. By hand (dev
backend on 18081 and Vite on 15174; ports 8080/5173 may still be held by older servers; a throwaway RustFS container on
19000 with throwaway keys because the machine's RustFS uses the user's own keys, removed afterwards): V3 ran on the dev
database; in "Daemon Check" the agent "Claude Writer" got a picture (PUT 200, GET 200, a first try against the wrong
store showed "File storage is not available" and 503), model Opus 5.5, effort High, permission Plan (all in the row,
the picture kept after the save), and a skill loaded from a `.md` file with a folded `description: >`. That last try
found a bug: the client parser showed "Description: >" (the server read it right). Fixed with the server's rules and 5
tests. Test data left in the dev database: agent "Claude Writer" of workspace "Daemon Check" (picture, opus, high, plan,
skill `release-notes`). Not done by hand: the real OS file picker, a run of real Claude with these options (it costs
money; the arguments are tested against a fake CLI), the dark theme.

Step 15 run: `./gradlew build` 1086 tests, 0 failures (`:backend:app:test` alone 285; the real-Claude smoke test
skipped), frontend 521 tests (40 files), E2E 1 test passing;
`typecheck`, `lint`, `build` clean. 14 backend break-the-rule checks (review gate without the flag, delete the last
status of a category, unique names, delete without a target, admin-only, attention settled by a status change, closed
issues not flagged, agent start keeping an in-progress status, review settling the flag, another workspace's status
reachable, two requests creating the starting statuses, migration attention and order, `moveAll` position) each
failed the right test; the frontend fork did 12 more (see its list in the step 15 section). By hand (dev backend on
port 18081 and Vite on 15174, because **ports 8080 and 5173 were held by an older backend and Vite that this session
could not stop**): V4 ran on the dev database with old data (a `pg_dump` was taken first, outside the repo): 5 To do,
12 In Progress (6 awaiting review, 1 failed), 4 Done, exactly the folded old counts; board with "Awaiting review" and
"Agent failed" labels; Statuses page: added "Code review" (purple, In progress), moved it up twice, the board showed
the column, a real mouse drag moved a card into it, deleting it asked where its issue goes and moved it to the bottom
of In Progress. Test data left in the dev database: workspace "Home Check", issue WEB-3 "Write the docs" is now in
In Progress (it was in To do). Not done by hand: a member (non-admin) on the Statuses page, the dark theme.

Step 14 run: `./gradlew build` 1007 tests (884 backend, 123 daemon; the real-Claude smoke test skipped), frontend
458 tests (37 files), E2E 1 test passing (the jar ran without any `STORAGE_*` set); `typecheck`, `lint`, `build`
clean. 5 break-the-rule checks each failed the right test: no
magic-byte check, no 2 MB check in the domain, old picture not deleted, any avatar ID served (unit tests), and the name
update wiping the avatar columns (`updatingTheNameKeepsTheAvatar`); plus the frontend without its size check. By hand
(RustFS from docker-compose with throwaway keys, dev backend on the dev database with old data, no `pg_dump` taken
since the migration only adds columns): V2 gave the 12 existing users an empty bio and no avatar; name and bio saved;
a PNG uploaded and shown on the page, the account menu, Members and an issue card; replaced by a JPEG (old URL 404,
old object gone from RustFS, bucket created on the first upload); 2 MB+ file 413 `upload.too_large` (the real servlet
limit), SVG named `.png` 400, no cookie 401, RustFS stopped 503 (log names no keys); photo removed (object gone).
Test data left: the demo user is now "Demo Nguyễn" with a bio, no photo. `.claude/launch.json` passes the throwaway
`STORAGE_*` keys to the backend.

After step 13: the Home page was removed and "My Issues" became the first sidebar entry and the
landing page (see "No home page"). Frontend 442 tests (35 files), `typecheck`, `lint`, `build` clean; 2 break-the-rule
checks (no redirect, wrong order) failed the right tests. By hand on the dev app: `/w/home-check` redirected to
`/issues`, "My Issues" first and marked. Backend untouched, so the Gradle build was not run.

Board and list rework (after the Home removal, **not committed yet**): board columns as tall as the screen and
scrolling inside, title/priority/assignee (and status in the list) editable on cards and rows, project shown on the
cards of My Issues. Frontend only: 466 tests (37 files), `typecheck`, `lint`, `build` clean; 2 break-the-rule checks
(keyboard guard, project name) failed the right tests. By hand on the dev app with a real mouse: 15 cards in one
column scrolled inside the column (page did not scroll), priority, assignee and title changed in place (spaces typed
in the title field), a drag to another column still worked, the project board shows no project line, the list view
edits. E2E and the Gradle build were not run. See "Board and list editing".

Last full run (step 13): `./gradlew build` 952 tests (829 backend, 123 daemon; the real-Claude smoke test skipped), frontend 429 tests (34 files), E2E 1 test passing;
`typecheck`, `lint`, `build` clean. 5 break-the-rule checks (one needed a new test first, see PLAN.md step 13). By hand
on the dev database with old data (a `pg_dump` was taken first, outside the repo): the migration gave each workspace
`General`/`GEN` with the old numbers; projects, issues, filter and archive checked in the browser. Not done by hand: a
real mouse or keyboard drag on a project board (checked through the move API instead).

Step 12 run: `./gradlew build` 865 tests (745 backend, 120 daemon; the real-Claude smoke test skipped),
frontend 374 tests (31 files), E2E 1 test passing; `typecheck`, `lint`, `build` clean. 5 break-the-rule checks each failed
the right test (see PLAN.md step 12). Not done by hand: the seed data on the real dev database (only an integration test
on Postgres).

Previous run (step 11): `./gradlew build` 851 tests (731 backend, 120 daemon; the real-Claude smoke test skipped),
frontend 371 tests (29 files); `typecheck`, `lint`, `build` clean. 12 break-the-rule checks each failed the right test.
By hand (mock daemon, dev backend): the inbox page updated live (no reload) when the mock agent finished an issue and
when a second user (logged in with the dev code from a script) assigned an issue; the badge counted 1, 2, then 1 after
opening a notification (which went to the issue) and 0 after "Mark all as read"; the second user's inbox stayed empty.
The usage page showed the dev data (9 runs, 2 agents, 5 issues) for 30 and 7 days, cost and runs per day, tooltips.

Step 10 run: `./gradlew build` 813 tests (696 backend, 117 daemon; the real-Claude smoke test skipped),
0 failures. Frontend unchanged since step 9 (357 tests). By hand: `doctor` and `start` found the real Claude Code
2.1.311 (from inside a Claude Code shell, `CLAUDECODE=1`), registered a `claude` runtime, and reported a wrong
`claude.permissionMode` and the `bypassPermissions` warning. With the user's permission (it costs money) the real
Claude ran: the smoke test (`ORCHESTRAGENT_RUN_REAL_CLAUDE=1`, haiku, answer then resume) passed, and in the app an
agent on haiku created a file → comment → in review → request changes → resumed the same session in the same folder
and edited the file → approve → done (each run under $0.01). A real stream-json run was recorded, cleaned of paths and
account details, and kept as the fixture `real-2.1.311-haiku.jsonl`. Always ask before running the real Claude.

Step 9 by hand: the daemon was run with the mock provider against the real app: assign →
in progress → live log → agent comment → in review → request changes (resumed in the same folder) → approve → done;
cancel of a hanging run; `[mock:fail]` → blocked. Ctrl+C (graceful stop) was **not** tried by hand: background
processes in this harness can only be killed hard; `DaemonTest` covers it.

## The daemon (step 9)

- Modules: `daemon-provider-api` (SPI, package `com.orchestragent.daemon.provider`), `daemon-provider-mock`,
  `daemon-cli` (packages `cli`, `cli.client`, `cli.config`, `cli.runner`). Jackson 3 (`tools.jackson`), picocli,
  JDK `HttpClient`. Tests use a fake server on the JDK `HttpServer` (`cli.testing.FakeServer`, `FakeDaemonApi`, which
  mimics the real server's rules) and the mock provider with a 5 ms step.
- Run it by hand: `./gradlew :daemon:daemon-cli:installDist`, then `orchestragent-daemon.bat` in
  `daemon/daemon-cli/build/install/orchestragent-daemon/bin`. Set `ORCHESTRAGENT_HOME` to a scratch folder so the
  user's real `~/.orchestragent` is not touched. Use `--server http://localhost:8080`: Vite listens on `[::1]` only and
  Java connects to `localhost` over IPv4. Stop the daemon before `installDist` again (Windows locks the jars).
- Short task IDs (logs, folder names) are the **last** 8 characters: the first ones of a UUIDv7 are a timestamp.
- A test that runs `start` must not be able to hang: `CommandsTest` wraps it in `assertTimeoutPreemptively`.
- Known, not fixed: when a browser leaves a page, the backend logs `AuthorizationDeniedException ... response is
  already committed` for the closing SSE stream (async dispatch goes through Spring Security again). Noise from
  step 6, unrelated to the daemon.

## The Claude Code provider (step 10)

- `daemon-provider-claude`, package `com.orchestragent.daemon.provider.claude`: `StreamJsonParser`, `ClaudeSettings`
  (the `"claude"` section of `config.json`, through `AgentProvider.configure(ProviderSettings)`), `Executables`
  (PATH/PATHEXT lookup; a `.cmd` runs as `cmd.exe /d /s /c "<whole line>"`, one argument, quoted by hand),
  `ClaudeProvider`.
- Process tests use `FakeClaude`, a Java main class in the test sources started as a real process
  (`java -cp <test classes> FakeClaude`); the scenario is named in the prompt (`scenario:hang`, ...). Tests that could
  hang use `assertTimeoutPreemptively`, and every fake child exits by itself after 2 minutes.
- **Windows pitfall found by a break-the-rule run:** a child process that survives keeps the CLI's stdout open, and
  closing that pipe from another thread blocks forever on Windows (JUnit `@Timeout` cannot interrupt it). The provider
  therefore kills every process it saw during the run when the run ends, and never waits on a pipe: it closes leftover
  streams on a background thread and stops the parser.
- `daemon-cli` commands get their providers from outside (`OrchestragentDaemon.commandLine(store, providers)`), so CLI
  tests use only the mock and never run a real `claude` found on the machine.
- Processes started in the background by this harness (`bootRun`, the daemon) survive `TaskStop`, and killing them by
  PID is not permitted here: ask the user to run `taskkill /PID ... /T /F`.

## Usage and inbox (step 11)

- Usage is a read model in the agent context (`UsageService`, `UsageReader` port, SQL in `UsageReaderAdapter`), not a
  context of its own. Inbox is the fifth context (`backend/inbox`, schema `inbox`, migration order 50).
- `IssueDetails` (issue-contract) gained `creatorType` and `creatorId`; test fakes that build it pass them too.
- `SseHub` knows the user of each connection (`register(workspaceId, userId)`, `publishToUser`); workspace events still
  reach everyone. `EventStreamController` registers with the user.
- `TaskWorkflowTestBase` is public so tests of other packages (`com.orchestragent.inbox`) can use the world it sets up.
- Frontend `fakeServer` answers `GET /api/workspaces/{id}/inbox/unread-count` with 0 when a test does not handle it
  (every workspace page asks for it, for the sidebar badge). That is the only default; tests of the badge handle it.
- The daily usage chart is plain HTML/CSS (no chart library), one measure at a time, with a table view.

## Projects (step 13)

- Projects are in the issue context: `Project`, `ProjectKey`, `IssueKey`, `ProjectPolicy`, `ProjectRepository` (domain),
  `ProjectService` (application), `ProjectController`, `ProjectEntity`, migration `issue/V3__projects.sql`. Inbox
  migration `inbox/V2__issue_key.sql` replaced `issue_number` with `issue_key`.
- Issue keys (`WEB-12`) are built by the server and never change, so they may be copied (inbox, daemon prompt, work
  folder). Issues store `project_key`; a composite FK keeps it equal to the project's. `projects.next_number` is not
  mapped in JPA on purpose (only `IssueNumbersAdapter` changes it with SQL).
- Old data: one `General` project with key `GEN` per workspace that had issues; inbox rows got `'GEN-' || issue_number`.
  The user's dev database is migrated (test data left in "Daemon Check": archived project `WEB` with `WEB-1..3`).
- Board positions stay per (workspace, status) across projects; a project board is a filtered view. Lists sort by
  `created_at` (numbers only compare inside a project).
- Live event `project.updated` (`{projectId}`) for every project change; the frontend invalidates
  `['workspaces', ws, 'projects']`.
- Frontend: `features/project` (pages `ProjectsPage`, `ProjectIssuesPage`, `ProjectFormDialog`, `suggestKey`), shared
  `issue/components/IssuesView` for the Issues page and the project page, routes `projects`, `projects/:projectKey`,
  `issues/:issueKey`. `issue/key.ts` is gone. Test fixtures: `ACM_PROJECT` (key `ACM`), so sample issues are still
  `ACM-n`; `fakeServer` answers the sidebar's `GET .../projects` with `[]` by default (the second and last default);
  `?includeArchived=true` (issue pages) must be handled by each test.
- Tests that open an SSE stream must create their project first and wait until its `ProjectChanged` publication is
  handled, or `project.updated` shows up in the stream (`EventStreamApiTest.projectAnnounced`).
- Integration tests create issues with `projectIn(workspaceId, cookie)` / `createProject(...)` from `IntegrationTest`.
- Board drag and drop (fixed after review): `IssueBoard` keeps an `Arrangement` (column order) from drag start until
  the issues prop changes after the drop. `onDragOver` moves the card into the column it is over (so the drop
  animation lands right); `onDragEnd` computes the final order synchronously (the cache update comes a microtask
  later, after the drag has ended). A card's sortable `data.status` is the column showing it, not `issue.status`.
  To measure it in the browser pane, widen the viewport first (`resize_window`): off-screen pointer events trigger
  dnd-kit auto-scroll. A hidden pane never finishes Web Animations, so the drop overlay stays there.

## Agents: picture, options, skills (step 16)

- Decided by the user: agents get an avatar; the model is a list of Claude models; Effort and Permission are
  dropdowns; a Skills tab lets people write a skill or upload a `.md` file in the agent-skill standard (SKILL.md with
  YAML frontmatter `name` and `description`).
- **Models** are a constant in the frontend (`features/agent/options.ts`: Fable 5.2 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5
  by full ID, plus the aliases `fable|opus|sonnet|haiku`). The server still stores free text (`Agent.validModel`), so old
  values (`haiku`) keep working and show as "Custom". Update the list when new models appear.
- **Effort** (`Effort`: low, medium, high, xhigh, max → `--effort`) and **permission mode** (`PermissionMode`: plan,
  acceptEdits, auto, dontAsk, bypassPermissions → `--permission-mode`; `manual` is left out on purpose). Both nullable =
  "default"; DB CHECKs and the domain agree. Controller parses codes (`agent.invalid_effort`,
  `agent.invalid_permission_mode`).
- **Security rule that the code alone does not explain:** an admin may edit an agent that runs on someone else's computer,
  so an agent's `bypassPermissions` is honoured only when that computer's daemon config allows it
  (`claude.allowBypassPermissions: true`, or the computer's own `permissionMode` is `bypassPermissions`); otherwise the run
  fails before the CLI starts (`permission_not_allowed`). The agent's other modes win over the computer's `permissionMode`.
  `ClaudeProvider.refuse` also rejects unknown modes/efforts (`invalid_options`).
- **Skills** (`Skill`, `SkillRepository`, `SkillService`, `SkillController`, table `agent.skills`): the whole SKILL.md text
  is stored; name and description are parsed from its frontmatter by `Skill.parse` (a small YAML subset: plain/quoted
  values, `>` and `|` blocks, indented continuation; line endings normalised to `\n`, BOM dropped, limits 50,000
  characters / 20 per agent / unique name per agent). The name is a folder name on the user's computer, so it is checked
  in four places: `Skill.parse`, the DB CHECK, the daemon's `SkillFiles` and the frontend. A claim carries every skill
  (`AgentInfo.skills`); `SkillFiles.install` writes `<task folder>/.claude/skills/<name>/SKILL.md` plus a marker file and
  removes earlier marked folders first (folders without the marker are never touched). Same manage rights as editing the
  agent; archived agents are frozen; members read.
- **Picture:** `Avatar` and `ImageType` moved from identity-domain to `shared-kernel` (`com.orchestragent.shared.image`) so
  both contexts use one set of rules. The agent row keeps `avatar_id`/`avatar_type`, written only by
  `AgentRepository.replaceAvatar` (one `UPDATE ... RETURNING`), never by `AgentEntity.update` (the columns are
  `insertable=false, updatable=false`), so an edit cannot undo a picture change. Objects are
  `agent/avatars/{agentId}/{avatarId}` (`AgentAvatarStorage` port, `ObjectStorageAgentAvatarStorage`). Unlike user
  pictures, agent pictures are served only to members of the workspace
  (`GET /api/workspaces/{ws}/agents/{id}/avatar/{avatarId}`). `AgentSummary` (contract) and the issue port
  `AgentDirectory.refs` carry `avatarUrl`, so `ActorView` of an agent assignee/author has a picture.
- Daemon: `RunRequest` has `effort`, `permissionMode`, `skills` (`RunRequest.SkillFile`); the old 5-argument constructor
  stays. `ProviderSettings.bool`. `ClaudeProvider.arguments(settings, mode, effort, model, resume)`.
- Compatibility constructors keep old tests short: `Agent.create` (7 args), `AgentDetails` (4 args), `AgentSummary` (4 args),
  `AgentInfo` (4 args), `RunRequest` (5 args).
- Test helpers: `Fakes.InMemorySkills`, `InMemoryAvatarStorage` (with `failing`), `InMemoryAgents.replaceAvatar` copies the
  agent (agents are plain objects there); `FakeAgents.add(name, avatarUrl)` in the issue tests;
  `FakeDaemonApi.task(..., AgentInfo)`.
- Frontend (built by a fork, reviewed by running everything and by hand): `features/agent` `options.ts`, `skills.ts`
  (client parser mirrors the server; keep them in step), `AgentAvatarPicker`, `AgentSkills`, `AgentSkillsDialog`,
  tabbed `AgentFormDialog` (Settings | Skills; Skills is disabled until the agent exists), shared
  `components/AgentAvatar`; `ActorAvatar` shows an agent's `avatarUrl`. Form field names: Name, Runs on (aria "Runtime"),
  Model, Effort, Permission, Instructions; buttons Upload/Change/Remove picture, Create/Save; skills: Add skill, Edit skill,
  Delete skill, Upload .md file, textarea "Skill content".
- Open points: nothing runs real Claude with these options in tests (only the fake CLI); skill supporting files (scripts,
  references next to SKILL.md) are not supported, only the SKILL.md; no per-skill enable switch; the model list is not
  fetched from Anthropic.

## Statuses (step 15)

- Decided by the user: statuses can be added, edited, deleted; each has a colour; scope is the workspace; the defaults
  are only To do, In Progress, Done. Decided with the user for the review gate: **category + flag** (not roles on
  statuses, not dropping the gate).
- **Category** (`todo`, `in_progress`, `done`) is what the workflow reads; names and colours are free. A workspace always
  keeps at least one status per category (`status.last_in_category`: the last one cannot be deleted or change
  category), at most 20 statuses (`StatusService.MAX_STATUSES`), names unique ignoring case (unique index on
  `lower(name)`), 1 to 30 characters. Nine colours as names (`StatusColor`), the UI maps them to tokens.
- **Review gate by flag:** `Issue.attention` is `review` or `failed` or null (`Attention`). Agent start: first
  `in_progress` status (the issue stays when already in one) and flag cleared; completed: flag `review`, status
  untouched; failed: flag `failed`; an issue in the `done` category is never flagged. Approve → first `done`
  status, send back → first `todo` status; both need `attention == review` (`issue.not_in_review`, 409). **Any status
  change clears the flag** (`Issue.moveTo`; `ReviewService` also calls `attend(null)` because the target may be the
  status the issue is already in). No more `blocked`: a failed run shows "Agent failed" and a system comment.
- `Status` (domain, was an enum) is a class; `StatusId`, `StatusCategory`, `StatusColor`, `StatusRepository`;
  `Workflow` (application, package-private) is where use cases ask for statuses: `all(ws)` **creates the three
  defaults when the workspace has none** (needs a writable transaction, so `StatusService.list` is not read-only),
  `existing(ws)` only reads (views of issues), `require`, `first(ws, category)`. The creation is
  `INSERT ... ON CONFLICT DO NOTHING` through `JdbcClient`, safe when two requests race
  (`twoRequestsCreatingTheStartingStatusesAtOnceLeaveOneOfEach`). There is no workspace-created event on purpose.
- `StatusService`: list/create/update/delete/reorder; admins and owners only (members read). Validates before it
  changes anything (in-memory fakes keep object identity, see "Pitfalls met in tests"). Delete with issues needs
  `moveIssuesTo` (`status.in_use` 409 otherwise); `IssueRepository.moveAll` shifts the whole column in one statement
  (order kept, below the target's last issue, attention cleared) and does not publish one event per issue: the
  `StatusChanged` event (live event `status.updated`, `{statusId}`) tells browsers to fetch statuses and issues again.
- Issue API: `status` is an object `{id, name, color, category}` (`StatusRef` in `Views`), `attention` string or null,
  requests take `statusId`, list filter `status` takes status IDs, move takes `{statusId, aboveId, belowId}`.
  `IssueDetails` (contract) has `statusCategory` (`todo|in_progress|done`) instead of `status`; `isClosed()` is the
  `done` category. `IssueUpdated` carries `statusId`.
- Migration `issue/V4__statuses.sql`: seeds the three statuses for workspaces that already have issues (others get
  them on first use), folds the seven old statuses (backlog/todo → To do; in progress/in review/blocked → In Progress,
  with `attention` review/failed; done/cancelled → Done), keeps the order of merged columns (100 million apart per old
  column), then drops `issues.status`. Composite FK `(workspace_id, status_id)` and no cascade: a status with issues
  cannot be deleted behind the application's back. `StatusMigrationTest` runs it on old-shape data in a scratch schema.
- `DevDataSeeder` uses the first status of each category; the old `in review`/`blocked`/`backlog`/`cancelled` seed
  issues now sit in the three statuses and have no flag.
- Test helpers: `Fakes.InMemoryStatuses.named(ws, name)` (creates the defaults, adds a "to do" status on demand);
  integration `TaskWorkflowTestBase.issueState` returns one word (`in_review` for the review flag, `blocked` for the
  failed flag, else the category) so the workflow tests still read as before; `createStatus`, `firstStatusOf`.
- Frontend (built by a fork, reviewed by running everything): `features/status` (schemas, api, hooks, palette,
  `StatusLozenge`, `StatusDot`, `ColorPicker`, `StatusFormDialog`, `DeleteStatusDialog`, `StatusesPage`), route
  `/w/:slug/settings/statuses`, `canManageStatuses` in `workspace/permissions.ts`. The board has one column per status
  from the query; filters drop saved status IDs that no longer exist (so browsers lose an old saved status filter once);
  `fakeServer` answers `GET .../statuses` with the three defaults (the third default next to unread-count and
  projects); `AttentionBadge` shows "Awaiting review" / "Agent failed" on cards, rows and the detail panel; the palette
  test reads `src/index.css` from disk because vitest runs with `css: false`. Orange, teal and pink are new tokens.
- Open points: reordering is by arrow buttons (no drag); no per-project statuses; the colour of a status is chosen from
  nine fixed colours; ports 8080/5173 may be held by old dev servers: restart them after this migration (an old backend
  cannot read the migrated database).

## Profile and object storage (step 14)

- Decided by the user: the avatar shows everywhere a person appears; page at Settings → Profile
  (`/w/:slug/settings/profile`, also in the account menu); no cropping. Email stays read-only.
- **MinIO images are gone** (Docker Hub `minio/minio` deleted, quay.io refuses anonymous pulls). The user chose
  **RustFS** (`rustfs/rustfs:1.0.5`, env `RUSTFS_ACCESS_KEY`/`RUSTFS_SECRET_KEY`, health `GET /health` on 9000, console
  9001) for docker-compose and Testcontainers (`StorageTestConfiguration`, a `GenericContainer` bean plus a
  `DynamicPropertyRegistrar`, imported by `IntegrationTest`). The client is the MinIO Java SDK 9.0.4 (plain S3; every
  call throws the checked `MinioException`, `ErrorResponseException.errorResponse().code()` gives `NoSuchKey`...).
- Platform `storage`: `ObjectStorage`, `S3ObjectStorage` (bucket created lazily on the first put, so the app and E2E
  start without a store), `StorageProperties` (`orchestragent.storage.*` ← `STORAGE_*`), `StorageUnavailableException`
  → 503. `GlobalExceptionHandler` overrides `handleMaxUploadSizeExceededException` → 413 `upload.too_large`.
- Identity: `DisplayName`, `Bio`, `ImageType` (magic bytes), `Avatar` (`forUpload` checks 2 MB) in the domain;
  `ProfileService`, `ProfileView`, `Profiles` (the one place building `UserView`/`ProfileView`/`avatarUrl`), port
  `AvatarStorage` in the application; `ObjectStorageAvatarStorage`, `MeController` (PATCH, PUT/DELETE avatar),
  `AvatarController` in infrastructure. `User` is immutable without `with...` methods: changes go through
  `UserRepository.updateProfile` (name, bio) and `replaceAvatar` (one `UPDATE ... RETURNING` of the old avatar), both
  plain SQL through `JdbcClient` so neither overwrites the other's columns.
- `UserView` gained `avatarUrl` (4 test fakes pass `null`); `MemberView/MemberResponse` and `ActorView/ActorResponse`
  carry it. MockMvc skips the multipart size limit, so the 413 is covered by `GlobalExceptionHandlerTest` and by hand.
- Frontend: `apiRequest` sends a `FormData` body as is; `fakeServer` records `rawBody`; `shared/components/UserAvatar`;
  `features/profile`. jsdom never loads images: `test/images.ts` `stubImagesAsLoaded()` makes Radix show `<img>`.
  `user.upload` honours `accept`, so the wrong-type test uses `userEvent.setup({ applyAccept: false })`.
- The user's `.env` has no `STORAGE_*` yet: `docker compose up` now fails until they add them (same `:?` rule as the
  database). For manual runs pass throwaway keys: `STORAGE_ACCESS_KEY=... STORAGE_SECRET_KEY=... docker compose up -d rustfs`.

## Board and list editing

- **App shell:** `WorkspaceLayout` is `h-svh`: the window never scrolls, only `<main>` (`overflow-y-auto`) does, so a
  page can fill the screen. The sidebar scrolls on its own. Issue pages wrap `IssuesView` in `flex h-full flex-col`;
  `IssuesView` is `flex-1` and gets `min-h-0` **only in board view** (without it the board grows with its cards and
  the columns run past the screen). The board is `min-h-80 flex-1`; each column's `<ul>` is the scroller.
- **In-place edits:** `issue/editing.ts` (`useIssueEditing`) gives cards and rows the members, agents and one
  function per field (errors toast, the old value stays because lists change only when the server confirms).
  `IssueFields` selects take `compact`; `EditableTitleLink` is the link plus a pencil. The project cannot be changed
  (issues cannot move between projects). The drag copy (`DragOverlay`) is the card without `editing`: static.
- **dnd-kit trap:** `useSortable` puts its keyboard listener on the `<li>`, and without an activator node Space or
  Enter from *any* child starts a drag (typing a space in the title field, opening a menu with the keyboard). The
  `<li>` therefore forwards `onKeyDown` only when the event target is the `<li>` itself. Controls inside the card
  also stop `pointerdown` from bubbling (Radix menus open on a press). jsdom cannot test the pointer part; it was
  checked by hand.
- `IssueCardView` shows the project (`projectName`) only when `IssueBoard` gets `projectNames`, which `IssuesView`
  passes on My Issues and not on a project page. The list always had the Project column there.
- `IssuesPage.test` "cut short" now finds the note by text: dnd-kit's live region is also `role="status"`.

## Agent mentions (after the markdown work, **not committed yet**)

- Decided by the user: an agent mentioned in a comment runs even when the issue is not assigned to it, and an agent can
  call another agent in its comment. Syntax, limits and the helper rule below are my choices; the user may change them.
- **Syntax:** `@` + the agent's name, case-insensitive, names may hold spaces. The server parses it (`Mentions` in
  `agent-domain`) against the active agents of the workspace, longest name first; `a@b` and `@Builder2` do not match.
  Nothing is stored about mentions: `TaskPlanner.commentAdded` reads the comment text through `IssueDirectory.listComments`
  (no change to `CommentAdded`). The frontend only helps typing (`shared/lib/mention.ts`, `MarkdownEditor` prop
  `mentionNames`, used by `CommentForm` and the send-back box of `ReviewBar`; descriptions do not offer it because
  editing one raises no `CommentAdded`).
- **Planner:** a person's comment wakes the assignee (`comment` / `changes_requested`) and every mentioned agent
  (`mention`); an agent's comment wakes only the mentioned ones; system comments wake nobody. An agent never wakes itself.
- **Loop guard (the part to review):** `agent_tasks.chain_depth` (migration `agent/V4__mentions.sql`). A person's comment
  starts at 0; a comment written by an agent gives depth = the author's latest completed task on the issue + 1 (found with
  `TaskRepository.findLastCompleted`, since the comment does not name its task). Past `AgentTask.MAX_CHAIN_DEPTH` (3) or
  with no such task, or on an issue in the `done` category, nothing is queued (fail closed).
- **Schema changes of the same migration:** trigger `mention` added; `source_event_id` is unique with `agent_id`
  (was alone); the "one queued task" index is per `(issue_id, agent_id)` (was per issue). `TaskRepository.existsQueuedForIssue`
  and `existsBySourceEvent` now take the agent. **A bug this exposed:** with several waiting tasks per issue the old claim
  could dispatch two tasks of one issue in one statement; the claim now picks only the oldest queued task per issue and
  takes `pg_advisory_xact_lock` first (two daemons could otherwise each take a different task of the same issue).
- **Helper rule:** `AgentTaskStarted/Completed/Failed` carry `mentioned` (trigger is `mention`). `AgentRunReactions` then
  writes the comment (result or system) but does not move the issue, set `review` or `failed`, nor clear the flag. Only the
  assignee's runs drive the workflow. Old 3/6/5-argument overloads and event constructors remain for old tests.
- **Daemon protocol (additive, needs the human's review like any daemon API change):** `ClaimedTask.teammates` (names of the
  other active agents, at most 30; empty from an old server). `PromptBuilder` has a `mention` goal and an "Other agents you
  can call" section with the names (one line each, so a name cannot add headings).
- **Test changed on purpose:** `TaskMaintenanceTest.anExpiredTask...` assumed one waiting task per issue; its helper made
  each task with a random agent. The rule is now per agent, so it uses one agent, and a new test covers another agent waiting.
- Run: `./gradlew build` 1224 tests, 0 failures (1 skipped: the real-Claude smoke test); frontend 638 tests (47 files),
  `typecheck`, `lint`, `build` clean. 4 backend and 2 frontend break-the-rule checks (no depth limit, self-mention, closed
  issue, helper moves the issue; Enter not stopped, Escape ignored) each failed the right test; the claim bug was found by
  `MentionApiTest.oneCommentCanStartSeveralAgentsAndTheyRunOneAfterTheOther` before it was fixed.
- Open points: retrying a failed mention task is refused (`task.agent_not_assigned`); mentions are not shown as links in
  rendered comments (they are plain text); no per-agent switch to refuse being mentioned; the depth is a constant, not a
  setting; a mention task for a non-assignee does not flag the issue, so a person only sees the answer as a comment (and
  an inbox notification to the issue's creator).

## Attachments (after agent mentions, **not committed yet**; changes the daemon API: needs human review)

- Decided by the user: people attach files to issues and comments; agents get them with the task; an agent can attach
  files and a comment when it answers. Everything below (limits, names, 24 h sweep) is my choice and may be changed.
- **Where:** the issue context (`Attachment`, `AttachmentId`, `AttachmentRepository` in the domain; `AttachmentService`,
  `AttachmentDirectoryService`, `AttachmentFiles`, `AttachmentLinker`, `AttachmentViews`, port `AttachmentStorage` in the
  application; `AttachmentController`, `ObjectStorageAttachmentStorage`, `AttachmentRepositoryAdapter`, `IssueDeletedListener`,
  `AttachmentSweeper` in the infrastructure; migration `issue/V5__attachments.sql`). The agent context reaches files only
  through the contract facade `AttachmentDirectory` (`list`, `open`, `stageForTask`). Objects:
  `issue/attachments/{issueId}/{attachmentId}`; platform `ObjectStorage` gained streaming `put(key, InputStream, size, type)`,
  `open(key)` and `deleteByPrefix(prefix/)` (the MinIO 9 SDK has no bulk delete overload that I could use: it removes one by one).
- **Three kinds of rows** (`staged`, `comment_id`): issue-level (`comment_id` null, not staged), comment-level, and **staged**
  (uploaded, waiting). A person stages with `POST .../comments/attachments`, then `POST .../comments {attachmentIds}`:
  `CommentService.add` validates (`AttachmentLinker.claim`: own staged files of this issue, no repeats, at most 10, else
  `400 attachment.invalid_ids|too_many`) **before** saving the comment, then links in the same transaction, so a mentioned agent
  finds the files when it claims. An agent's files are staged by the daemon per task (`task_id`); `AgentRunReactions.taskCompleted`
  (new overload with `taskId`; `AgentTaskListener` passes it) links every file staged by that task to the result comment, only when
  the comment is written (an event redelivery writes and links nothing twice). A failed task attaches nothing. Staged files older
  than `Attachment.STAGED_LIFETIME` (24 h) are deleted with their objects by `AttachmentSweeper` (every 10 minutes).
- **Security rules (each tested):** the file name is a label (`Attachment.validName`: last path part, no control or bidi
  characters, 1 to 255) and never a path; no content type is stored; downloads are always `application/octet-stream` +
  `Content-Disposition: attachment` + `nosniff` + CSP `default-src 'none'; sandbox` + `no-store`; members only (outsider 404);
  staged files exist only for their uploader (404 for everyone else, admins included); delete by uploader, admin or owner
  (`403 attachment.delete_forbidden`); deleting an issue removes the objects by prefix in `IssueDeletedListener` (async,
  retried by Modulith; the rows go by `ON DELETE CASCADE`). The servlet limit is now 10 MB (was 2 MB), so an avatar between 2 and
  10 MB is `400 avatar.too_large` from the domain instead of `413`; `GlobalExceptionHandlerTest` still covers the 413 mapping.
- **Daemon API** (additive): `ClaimedTask.issue.attachments[]`, `comments[].attachments[]` (`AttachmentInfo {id, fileName,
  sizeBytes}`; null from an old server becomes an empty list). `GET /api/daemon/tasks/{taskId}/attachments/{id}` is allowed
  only for the token owner's task in `dispatched`/`running` while the owner is still a member (`TaskExecutionService.openAttachment`;
  409 `task.not_active` otherwise, 404 for another issue's or a staged file). `POST /api/daemon/tasks/{taskId}/attachments`
  (multipart) only for a `running` task; the limits are the issue context's. Review focus: `TaskExecutionService.openAttachment` /
  `addAttachment`, `DaemonController`, `AttachmentDirectoryService`.
- **Daemon:** `Attachments` (download into `<workDir>/attachments/<id>/<SafeFileNames>`, after `start`, before the prompt;
  always downloaded again, no cache; collect from `<workDir>/outputs/` after a successful run), `SafeFileNames`, `PromptBuilder`
  (`build(task, files)`: file lines under the issue and each comment, "untrusted input" paragraph only when there are files, the
  `outputs/` paragraph always), `DaemonClient.downloadAttachment` (bounded copy, deletes a partial file) and `uploadAttachment`
  (multipart streamed from disk, **not retried**: a repeat would store the file twice). A file that cannot be uploaded is named in
  the output ("Files not attached:"). Links the agent leaves are removed, not followed: `Attachments.plainDirectory` checks with
  `NOFOLLOW_LINKS` (a Windows junction counts as "other"), and `collectOutputs` takes only plain files directly in `outputs/`
  written since the run began (2 s slack). Limits are repeated in the daemon (10 MB, 10 outputs, 100 MB downloaded per run).
  The mock provider names the files it can read and writes `outputs/mock-report.md` on `[mock:attach]` (the marker is not
  repeated in its answer, or a later run would see it in the comments).
- **Frontend** (built by a fork, reviewed by running everything):
  `features/issue/attachments.ts` (limits, `uploadErrorMessage`), `useStagedFiles`, `AttachmentPicker`, `AttachmentList`,
  `IssueAttachments`; `attachmentSchema.url` must start with `/api/`; `GET .../attachments` has no default in `fakeServer` (five
  test files got a handler line); the send-back box of `ReviewBar` has no attachments; `issue.updated` with field `attachments`
  refreshes the list and comment files come with `comment.created`.
- Test helpers: `Fakes.InMemoryAttachments`, `InMemoryAttachmentStorage` (with `failing`), `TaskFakes.FakeAttachments`,
  `FakeAccess.leave`, `FakeDaemonApi.attachmentContent|uploads|refusedUploads|brokenDownloads`. Backend MockMvc multipart builders
  are not `MockHttpServletRequestBuilder`: `as(...)` and `daemon(...)` do not accept them (use `.cookie(...).with(xsrf())` and
  `.header("Authorization", ...)` directly). Shell heredocs eat backslashes: write Java test files with the Write tool.
- Run: `./gradlew build` 1365 tests, 0 failures (3 skipped: the real-Claude smoke test and the two file-link tests above);
  frontend 688 tests (49 files), `typecheck`, `lint`, `build` clean. 22 backend/daemon break-the-rule checks (name keeps path
  parts, bidi characters allowed, download inline, comment takes anyone's draft, staged file downloadable by people and by the
  daemon, anyone deletes, no per-issue limit, result comment ignores the task's files, issue delete keeps files, sweeper keeps
  objects, daemon download/upload without the state check, former member downloads, file name used as path, links in outputs
  taken, links in folders followed, old outputs sent again, prompt not calling files untrusted, client reads without limit, size
  mismatch accepted, more than 10 outputs) each failed the right test; the frontend fork did 8 more. By hand (backend on 18082,
  Vite on 15175, mock daemon, throwaway RustFS on 19000 with throwaway keys, removed afterwards; V5 ran on the dev database): a
  file uploaded to WEB-3 showed in the list and downloaded as `application/octet-stream` + `attachment` + `nosniff` + CSP with a
  Vietnamese name; in "Daemon Check" the agent "Attach Bot" on issue GEN-7 got `numbers.txt` in
  `attachments/<id>/`, answered with `outputs/mock-report.md` attached to its comment (shown without reload), and after a comment
  with `build.log` the second run (resumed folder) saw all three files; a 0-byte file was refused in the browser. Test data left:
  workspace "Daemon Check" agent "Attach Bot", issue GEN-7, a file on WEB-3, API token "attach-check". Not done by hand: the real
  file picker, drag and drop, the dark theme, real Claude with these prompts. The backend (18082), Vite (15175) and the mock daemon
  of this check may still be running: ask the user to `taskkill` them.
- Open points: no image preview or thumbnails; no drag and drop; no per-agent or per-workspace switch or storage quota; a
  member can fill an issue's 100 slots with staged files for 24 h; comments cannot be deleted, so "deleting a comment" does not
  exist yet (when it does, its objects must go too: use `AttachmentRepository`); the send-back comment of a review cannot carry
  files; skills still cannot ship supporting files; real Claude was not run with the new prompt; two tests of file links
  (`aFileThatTheAgentReplacedByALinkIsReplacedNotFollowed`, `aLinkToAnotherFileIsNeverTakenSoAnAgentCannotHandOverASecret`) are
  skipped on a Windows account that may not create symbolic links (the junction variants run).

## No approve box, agent activity among the comments (after attachments, **not committed yet**)

- Decided by the user: no "Waiting for your review" box with Approve / Request changes. A person accepts an agent's work by
  writing a comment; the agent recognises it by itself. While an agent runs, the comments show "Agent running" like a chat
  "typing" indicator, with a button for the log (in a popup); a failed run shows its error and a Retry button.
- **Frontend only, plus one prompt sentence.** `ReviewBar` and its test are deleted, with `approveIssue`, `requestChanges`,
  `useApproveIssue`, `useRequestChanges` and `requestChangesFormSchema`. The server keeps `POST .../approve` and
  `.../request-changes` and the `changes_requested` trigger (nothing in the web app calls them now; remove them when the user
  agrees). The `review` flag still exists: it is set when an agent finishes and cleared when an agent starts again (a person's
  comment wakes the assignee), or by any status change. A person finishes an issue by moving it to a done status. `PromptBuilder`'s
  `comment` goal says there is no approve button and that a comment that only accepts the work needs one short acknowledgement
  (`PromptBuilderTest.aCommentTellsTheAgentThatAcceptingItsWorkIsDoneWithAComment`). `StatusesPage` category texts no longer
  talk about approving.
- **`features/task`:** `AgentActivity` (after `CommentTimeline`, list "Agent activity": one bubble per run in progress and per
  agent whose newest run failed, oldest first; buttons "View log of run N", "Cancel run N", "Retry run N"; no Retry when the trigger
  is `mention`, the server refuses it), `TypingDots` (bouncing dots, `motion-reduce` stops them), `TaskLogDialog` (Radix dialog around
  the unchanged `TaskLog`, mounted only while open, so the log is fetched on demand), `runsInProgress` in `schemas.ts` (shared rule: every
  active run, plus the failure of an agent's newest run). `AgentRunsPanel` is now **"Run history"** (finished runs only, no
  Cancel/Retry, "View log" opens the same dialog; it shows nothing until a run has ended); `TaskRunCard` lost its inline log and
  actions. Run numbers count all runs in time order. `triggerSchema` now includes `mention` (the server already sent it: a mention
  task made the runs list fail to parse before).
- Tests: `AgentRuns.test.tsx` was rewritten for this (32 tests; the old ones tested the inline log and the buttons of the old panel,
  which no longer exist). E2E `review-flow.spec.ts`: the story now answers with a comment and sets the status to Done.
- Run: frontend 681 tests (48 files; 688 before the change, `ReviewBar.test` removed and `AgentRuns.test` rewritten), `typecheck`, `lint`, `build` clean; E2E 1 test passing;
  daemon tests pass; 7 break-the-rule checks (typing dots, retry for a mention run, old failures shown, history repeating runs
  in progress, cancel on a failed run, error text hidden, `mention` unknown to the schema) each failed the right tests. By hand
  (backend 18082, Vite 15175, mock daemon, GEN-7): no review box; a comment with `[mock:hang]` showed "Attach Bot is running" with
  bouncing dots (computed animation `bounce`), "View log" opened the dialog with the live lines, Cancel removed the bubble; a comment
  with `[mock:fail]` showed "could not finish this run" with the error and Retry, which queued the run again ("is waiting for a
  computer"). Not done by hand: the dark theme, a narrow screen, reduced-motion.

## Markdown text (after step 16, **not committed yet**)

- Issue descriptions and comments (people's, agents', system's) are markdown. Stored as plain text as before: no
  backend change, the 20,000-character limit stays. Frontend only; project descriptions, task logs and skill text are
  still plain.
- `shared/components/Markdown` renders with `react-markdown` + `remark-gfm` (tables, task lists, strikethrough) +
  `remark-breaks` (a single line break stays a line break, as when text was `whitespace-pre-wrap`; old plain comments
  look the same). Styled by mapping elements to token classes (no typography plugin). **Safety rules, each tested:**
  no `rehype-raw` (raw HTML shows as text), react-markdown's default `urlTransform` drops `javascript:`/`data:`
  addresses (never pass your own), links are `target=_blank rel="noopener noreferrer"`, images become links (an agent's
  text must not make a browser fetch an address it names), headings render one level lower (`#`/`##` → h3, so the page
  keeps its own h1/h2).
- `shared/components/MarkdownEditor`: Write tab (the `Textarea`, 7 format buttons, Ctrl/Cmd+B/I/K, Ctrl/Cmd+Enter calls
  `onSubmit`) and Preview tab. Controlled (`value`/`onChange`), so forms use `Controller`. The pure text edits are in
  `shared/lib/markdownFormat.ts` (`applyFormat`: wraps or unwraps, link, line prefixes; tested without a DOM).
  Used in `InlineDescription`, `CommentForm`, `ReviewBar` (send-back comment) and `CreateIssueDialog`.
- `InlineDescription` is no longer one button holding the text (links inside it must work): the text is a div, a click
  on it (not on a link, not while selecting) or the pencil `Edit description` opens the editor; an empty description is
  still one button. Three `IssueDetailPage` tests that read the text off that button were changed for this on purpose.
- Not WYSIWYG on purpose: the editors for that (MDXEditor ~560 kB gzip, Milkdown, Tiptap) are heavy and their
  `contenteditable` is hard to test in jsdom. If wanted later, replace only `MarkdownEditor` (load it with `React.lazy`);
  `Markdown` and the stored text stay.
- Run: frontend 616 tests (46 files), `typecheck`, `lint`, `build` clean; 6 break-the-rule checks (any link address
  allowed, real images, no `remark-breaks`, plain Enter submits, no unwrap on a second press, comments as plain text)
  each failed the right test. By hand on the dev app (backend 18081, Vite 15174): a description with heading, bold,
  code, table, link, raw `<script>` and an image rendered as designed (no script, no img, links safe); a comment with a
  code block and a task list; Ctrl+B kept the selection, Preview showed the bold text, Save stored `**...**`. E2E and
  the Gradle build were not run. Not done by hand: dark theme, a long table on a narrow screen, touch.

## Logo (after the no-approve-box work, **not committed yet**)

- Chosen by the user from several concepts ("Triad"): three round-capped arcs turning around one centre, two blue
  (people) and one violet (the agent). No tile behind it. Drawn once in `shared/layout/Logo.tsx` (`LogoMark`, colours
  from the tokens `--logo-blue|sky|violet`, light and dark values in `index.css`), and again as plain SVG in
  `frontend/public/favicon.svg` (switches colours with `prefers-color-scheme`) and `docs/brand/` (`logo-mark`,
  `logo-mark-dark`, `logo-lockup`; the lockup text uses the system font stack, it is not outlined). Keep the four in
  step when the shape changes. Frontend only: 681 tests, `typecheck`, `lint` pass; checked by eye on the login page
  (light and dark) and the favicon at large size. Not checked: the real tab icon at 16 px, the sidebar.

## No home page (decided by the user, after step 13)

- A Home page (needs-you lists, agent activity, setup checklist) was built and then **removed on purpose**: the user
  found it unnecessary. Do not bring it back unasked.
- Landing: the workspace address `/w/:slug` redirects (replace) to `/w/:slug/issues`, so signing in, switching workspace
  and the root redirect all end on the issues page. The sidebar starts with **My Issues** (was "Issues", the page
  title is "My Issues" too), then Inbox. The page is still every issue of the workspace, not filtered to the user.
  The issue page's back link still says "Issues".
- Tests that used the Home heading to prove which workspace opened now call `expectWorkspaceOpen(name)` in
  `WorkspaceNavigation.test.tsx` (the switcher names the workspace; the heading alone does not change on a switch).

## Hardening, seed data and E2E (step 12)

- Rate limit of `POST /api/auth/code` per IP: `SlidingWindowRateLimiter` (platform, in memory) used by `AuthController`;
  bean `authCodeRateLimiter` in `IdentityConfig`. The `test` profile sets the limit very high because the whole suite
  shares one address; `AuthCodeRateLimitTest` has its own context with limit 3. Behind a proxy:
  `server.forward-headers-strategy=native`.
- `DevDataSeeder` (`backend/app/.../dev`, `dev` profile): demo user `demo@example.com`, workspace "Demo", 8 issues, no
  agents (an agent needs a runtime, which only a real daemon creates). `backend/app` therefore depends on three
  `*-application` modules; nothing else may use them.
- `RouteErrorPage` is the `errorElement` of every page route. Every page already had loading, empty and error states.
- E2E: `pnpm -C e2e test` (set `JAVA_HOME` first; Docker must run). Own ports 18080/15173 and own database
  `orchestragent_e2e` (recreated with `docker exec` into `orchestragent-postgres`), real Chrome (no browser download),
  `E2E_SKIP_BUILD=1` skips Gradle. The test starts the daemon itself after creating the workspace (a daemon registers
  only in workspaces that exist at start). Logs: `e2e/test-results/logs/`.
- Experiment trap: `git checkout <file>` to undo a break-the-rule experiment destroys uncommitted work (the whole step
  is uncommitted); copy the file to a temp folder first and copy it back.
- Docs: README has the architecture diagrams (Mermaid), the provider guide and the demo script;
  `docs/architecture-report.md` (Vietnamese) is the report material.

## Working agreements with this user

- The user speaks Vietnamese; reply in Vietnamese. Code, comments, identifiers, logs and error messages stay English.
- **Never run `git commit` or `git push`.** The user reviews and commits after each step, then says "Làm Bước N luôn".
  Suggest a Conventional Commits message at the end of a step.
- Each step ends with: build passes, tests pass, a manual check in the real app when the step has UI or runtime
  behaviour, docs updated (`README.md`, `PLAN.md`), and a closing message with what was done, what was found, what
  is not done or not verified.
- Check that tests can fail: after writing tests for a rule, break the rule temporarily, see the test fail, restore.
  Report only what was actually run.
- Do not change an existing test just to make it pass. When behaviour changes on purpose, update the test and say why.

## Environment (Windows)

- `java` is not on PATH: `export JAVA_HOME="$USERPROFILE/.gradle/jdks/eclipse_adoptium-21-amd64-windows.2"`.
- `pnpm` is not installed globally: `corepack pnpm@10.18.0 -C frontend <command>`.
- Docker Desktop must run for integration tests (Testcontainers) and for `docker compose up -d` (Postgres, Mailpit).
- `.env` has an empty `JWT_SECRET` and must not be edited. For manual runs pass a throwaway one in the environment
  with `DEV_LOGIN_CODE=123456` and `--spring.profiles.active=dev` (that code logs in any address).
- In this harness, long shell heredocs and commands full of backticks or nested quotes fail or get blocked. Create
  and edit files with the Write and Edit tools. Shell state does not carry over: start every Gradle or pnpm command
  with `cd` to the repo root.

## Architecture decisions worth knowing

- Modular monolith; each context (`identity`, `workspace`, `issue`, `agent`, `inbox`) has four layer modules and its own
  Postgres schema and Flyway location. Migration order: platform 0, identity 10, workspace 20, issue 30, agent 40.
  Contexts reach each other only through `*-contract` (facades: `WorkspaceAccess`, `WorkspaceDirectory`, `UserDirectory`,
  `AgentDirectory`, `IssueDirectory`; integration events). ArchUnit and `SchemaIsolationTest` enforce it.
- Event listeners (`@ApplicationModuleListener`) live in `*-infrastructure` and only forward to application services;
  the logic and the idempotency are in `*-application`. `@EnableAsync` is on, so listeners run after commit on their
  own thread: tests wait with Awaitility. `completion-mode: delete` keeps `event_publication` from growing.
- Idempotency of events is by **source event**: a task and a comment that an event causes store its `source_event_id`
  (unique; for tasks unique together with the agent, since one comment can wake several agents, see "Agent
  mentions"). This replaces the `(issue_id, trigger, trigger_comment_id)` key of the plan.
- Auth: passwordless email code; JWT in HttpOnly cookie `oa_session`; CSRF double-submit cookie. The daemon API
  (`/api/daemon/**`) has its own filter chain: API tokens (`oat_...`) only, no cookies, no CSRF. A token is not a
  browser session and a cookie is not a daemon token (both are tested). Outsiders get 404, not 403, on workspace
  endpoints.
- Workspace roles: owner manages anyone, admin manages members only, member nobody; always at least one owner.
  `MemberPolicy` (backend) and `permissions.ts` (frontend) share hand-written truth tables.
- Issues: any status may follow any other; the board has one column per status of the workspace (see "Statuses (step
  15)"). Drag and drop sends `{statusId, aboveId, belowId}` and the server computes a float `position` (renumbers a column when neighbours get too
  close; a stale drop is 409 `issue.stale_move`). Only the creator, admins and owners delete an issue.
- Agents: an agent runs work on the computer of whoever owns its runtime, so **a person can only point an agent at their
  own runtime** (even an admin). Creator, admins and owners edit, archive, restore (`AgentPolicy`). Active names are
  unique ignoring case (partial unique index). Archived agents cannot be assigned or edited, but keep their name.
- Tasks: states `queued, dispatched, running, completed, failed, cancelled`. One queued task per issue and agent
  (partial unique index). Claim is one SQL statement with `FOR UPDATE SKIP LOCKED` that picks only the oldest queued
  task of each issue, behind a Postgres advisory lock; a task waits while another task of its issue is dispatched or
  running. Lease is 60 s; runtimes silent for 90 s go offline; a job every 30 s requeues expired leases
  and fails running tasks of offline runtimes (`runtime_offline`). `@Version` on `agent_tasks`. Daemon calls that
  may be retried (start, complete, fail, messages) are idempotent; reports for a cancelled task are ignored.
- Review gate (by category and flag, see "Statuses (step 15)"): task started, issue to the first in-progress status;
  completed, the result becomes an agent comment and the issue is flagged `review`; failed, a system comment and the
  flag `failed`. An agent can never mark an issue done. Any member approves or sends back (comment required); both
  need the flag `review`. The send-back comment carries `changesRequested` in `CommentAdded`, so it causes exactly
  one task.
- Realtime: `GET /api/workspaces/{id}/events` (members only). Events say only what changed (`issue.created|updated|deleted`,
  `comment.created`, `project.updated`, `status.updated`, `task.updated`, `task.message`); the client invalidates queries and refetches. The `heartbeat`
  event is a real event (browsers hide SSE comments), and the client treats 60 s of silence as a dead connection.
- Frontend: every response is parsed with zod, no `as` and no `any` outside `shared/ui` (lint errors). Colours only as
  tokens in `index.css` (a test forbids raw colours). Query keys always contain the workspace ID. `fakeServer` fails any
  unhandled request, so tests that render a page must handle every request that page makes. Every element with
  `overflow-auto`/`overflow-x-auto` must also be `relative` (a test checks it): otherwise absolute children such as
  `sr-only` texts escape it and the whole page scrolls sideways (that was the board's case).

## Known limitations and open points

- A daemon registers in the workspaces its owner has when it starts; joining another workspace needs a restart.
- Issues cannot move to another project and project keys cannot change; no per-project roles; a new workspace has no
  project until someone creates one.
- Real stream-json has more message kinds than the parser shows (`system/thinking_tokens`, `rate_limit_event`,
  thinking blocks); they are skipped on purpose. Only one real recording exists (haiku, 2.1.311).
- Cancelling a task leaves the issue in its current status (usually in progress) until someone moves it.
- Statuses: a rename or recolour reaches issues through `status.updated` (the client refetches issues); two admins
  creating a status with the same name at the same moment can still get a unique violation (500) on the second one;
  deleting a status does not send one `issue.updated` per moved issue.
- `AgentTaskStarted` and `AgentTaskCompleted` are handled on different threads; in theory they can swap if they arrive
  within milliseconds and leave the issue in progress. Not seen in practice.
- Two events racing can make one listener hit a unique violation; Modulith redelivers and the next run skips it.
- Not done: limits on invitations, workspaces and agents per user; mobile navigation (the sidebar is hidden below `md`);
  unassigning issues of members who leave a workspace; per-user limits and a rate limit on other endpoints; E2E on CI and failure scenarios in E2E.
- Review focus for steps 2 and 8 (authentication and the daemon API): `DaemonSecurityConfig`, `DaemonController`,
  `TaskExecutionService` (ownership and membership checks), the claim SQL in `TaskRepositoryAdapter`.
- Review focus for step 13 (daemon protocol change): `IssueInfo` (new `key`, `label()`), its mapping in
  `DaemonController`, and how the daemon uses the server-sent key: `PromptBuilder` (heading through `oneLine`) and
  `WorkDirs.folderLabel` (only letters, digits and dashes reach the file system, otherwise the number).

## Pitfalls met in tests

- MockMvc cannot exercise Tomcat's real async dispatch of SSE; that was checked by hand with two browser tabs.
- Sonner toasts live in a global store; `test/setup.ts` dismisses them before each test.
- `vi.unstubAllGlobals()` in a test removes the stubbed `EventSource`; `setup.ts` stubs it again before each test.
- Scheduled SSE heartbeats can arrive in any open stream during a test; event assertions must ignore `heartbeat`.
- `JsonPath.read` inside `String.valueOf(...)` picks the `char[]` overload: assign to an `Object` first.
- The in-memory fakes in application tests keep object identity, so a service that changes an object before a check that
  can fail leaves it changed; validate first, then change.
