# Proposal

## Why

The v2 PRD signs people in with a 6-digit code sent by email, and connects computers with a personal access token
that the user creates in the web app and pastes into the CLI. The user decided (2026-12-11, revised 2026-12-13) to
sign in with Google only, with no extra confirmation step, to give the web app and the CLI the same kind of session
(short access token, rotating refresh token, revocation list in Redis), and to make the CLI sign in through the web
sign-in instead of a pasted token. No sign-in code exists yet on the `rebuild` branch (only empty folders), so this
is the moment to change the design before Steps 1, 2 and 8 of `PLAN.md` build the old one.

## What Changes

- **BREAKING** (against the current PRD draft): Google is the only way to sign in. The email-code sign-in, its
  endpoints and the dev shortcut `DEV_LOGIN_CODE` are dropped. A completed Google sign-in starts the session at once:
  no code, no email, no device check. The first Google sign-in creates the account; the account is tied to the Google
  account, not to the email address.
- Any Google account may sign in (Gmail and Google Workspace). An optional setting limits sign-in to a list of email
  domains (`AUTH_ALLOWED_DOMAINS`, empty = no limit); it is checked again at every token refresh, so it also ends
  existing sessions and computers outside the list.
- Sessions, for the browser and for computers alike, are a pair of tokens created by the server: an access token
  (15 minutes) and a refresh token (7 days, renewed at each refresh, rotated at each use). Signing out, logging out,
  logging in again and disconnecting a computer put tokens on a revocation list kept in Redis. A refresh token used
  again after it was replaced revokes every token of that sign-in.
- `orchestragent login` uses a device authorization flow: the CLI opens the app's `/device` page with the
  connection code already in the link, the person signs in with Google if needed and approves the computer, and the
  CLI receives its tokens. The approval screen is never skipped. Logging in again revokes the computer's previous
  tokens. New commands: `orchestragent logout` and `orchestragent whoami`; `orchestragent sandbox check` also
  tries to read the computer's tokens from inside the sandbox.
- **BREAKING** (against the current PRD draft): personal access tokens created by hand are removed. The API tokens
  page is removed; the Computers page lists the connected computers, each of which can be disconnected.
- **BREAKING** (against `docs/TECHNICAL-DESIGN.md` section 8): the single long-lived JWT cookie `oa_session` and
  the `oat_...` API tokens are replaced by the token pair above. Redis becomes a required service.
- Signing in sends no email. Development, automated tests and E2E use a fake OpenID Connect server in place of
  Google; nothing calls Google in tests.

## Capabilities

### New Capabilities

- `user-sign-in`: signing in to the web app with a Google account: who may sign in, how the account is identified,
  how long a browser session lasts and how it is renewed and revoked, returning to the requested page, signing out,
  and how invitations match an account.
- `computer-connection`: connecting a computer with `orchestragent login` (device authorization flow): the
  connection code and link, the approval screen, the tokens handed to the CLI and how they are renewed and revoked,
  failure cases, `logout` and `whoami`, the list of connected computers and disconnecting one.

### Modified Capabilities

None: `openspec/specs/` is empty. The requirements this change replaces exist only in `docs/PRD.md` section 5
(email-code sign-in, personal access tokens) and section 14 (connecting a computer with a token); a task of this
change rewrites them.

## Impact

- **Documents:** `docs/PRD.md` sections 5, 14 and 20 (limits); `docs/TECHNICAL-DESIGN.md` sections 2 (stack:
  Redis), 6 (CLI `login`, `logout`, `whoami`, `sandbox check`), 7 (daemon API: device and token endpoints,
  Bearer access token), 8 (auth, `identity` schema, Redis) and 9; `docs/UI-SPEC.md` sections 4, 6.1, 6.11 and the
  settings pages (API tokens page removed); `PLAN.md` Steps 0, 1, 2, 8 and section 2; `.env.example`;
  `.claude/rules/frontend-structure.md` feature list (`token` goes away; ask the human first). The Claude Design
  canvas page 6 needs a new sign-in screen and the device approval screen, and page 5 the connected-computers list.
- **Backend (`identity` area):** Google OpenID Connect sign-in, token issue, refresh, rotation and revocation,
  device authorization requests, the `machines` table, rate limits in Redis; migration `identity/V1` takes the new
  shape (nothing is merged yet, so no data migration). Sign-in needs no mail.
- **Daemon API contract (`contracts/`, `oa_protocol`, `presentation/daemon`):** device, token refresh and token
  revoke endpoints; the daemon API takes a Bearer access token instead of `oat_...`. Needs human review.
- **CLI:** `orchestragent login` rewritten (no token prompt), automatic refresh, `logout`, `whoami`, a new
  check in `sandbox check`; a machine ID identifies the computer.
- **Frontend:** `features/auth` (Google button, `/device` approval page, silent refresh); `features/computer`
  (connected computers, disconnect); `features/token` is dropped; the Computers page no longer asks for a token.
- **Infrastructure and dependencies:** Redis (docker-compose, Testcontainers, E2E; no persistence); Spring Security
  OAuth2 client; Spring Data Redis; a fake OIDC server image for docker-compose, Testcontainers and E2E.
- **Configuration:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_OIDC_ISSUER_URI`,
  `AUTH_ALLOWED_DOMAINS`, `APP_BASE_URL`, `JWT_SECRET`, `REDIS_URL`. A Google Cloud OAuth client must be created
  by the human for real use.
- **Review:** authentication, computer credentials and the daemon API all change: human review is required
  (`AGENTS.md` general rule 4).
