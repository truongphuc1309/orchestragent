# Design

## Context

See `proposal.md` for the motivation and `specs/` for the required behaviour. Constraints that shape the
approach:

- Nothing of sign-in is built yet on `rebuild`. `docs/TECHNICAL-DESIGN.md` section 8 proposed one long-lived JWT
  cookie `oa_session` and `oat_...` API tokens for the daemon; this change replaces both (decided by the user,
  2026-12-13). The CSRF double-submit cookie for the browser API and the separate filter chain for
  `/api/daemon/**` stay.
- Backend is one Maven module packaged by layer; all of this belongs to the `identity` area and its schema
  (`.claude/rules/backend-structure.md`). The daemon API wire shapes live in `contracts/`, `presentation/daemon`
  and `cli/crates/oa_protocol` and change together (`project-structure.md` rule 3).
- In development the browser talks to Vite, which proxies `/api` to Spring. Cookies set during the Google
  redirect must land on the same origin the SPA uses.
- Tests never call Google, as they never call a real agent CLI.

## Goals / Non-Goals

**Goals:**

- One sign-in path (Google) and one session model (access + refresh token) for the web app and the CLI.
- Revocation that takes effect at once: sign-out, logout, login again, disconnect, replayed refresh token.
- The CLI never sees Google tokens, and works on computers without a browser.
- The server keeps no copy of any credential: Postgres and Redis hold only identifiers (`jti`, `fid`) and hashes.

**Non-Goals:**

- Other identity providers, a second factor (email code, TOTP, passkeys) or trusted devices.
- "Sign out everywhere" (all browsers and computers at once): dropped for now by the user; per-computer disconnect
  stays. A per-user revocation marker is therefore not built.
- A list of open browser sessions.
- Any email sent by sign-in or by connecting a computer.
- Using Google APIs; only the OpenID Connect identity (`openid email profile` scopes) is requested.
- Importing the Google profile picture: the profile picture stays the user's own upload (PRD section 5).
- Redis persistence (AOF or snapshots): not enabled, by the user's decision (see Risks).
- Signing-key rotation: the token header carries `kid` so it can be added later.
- Machine-to-machine access for CI (dropped with hand-made tokens; may come back later as its own change).

## Decisions

### D1. Google sign-in through Spring Security's OAuth2 client, kept stateless

`oauth2Login()` with the Google registration handles the authorization request, `state`, `nonce`, PKCE, the code
exchange, ID token signature and claim checks (issuer, audience, expiry) with Google's published keys. Two pieces
are replaced so the app stays without an HTTP session:

- an `AuthorizationRequestRepository` that keeps the pending authorization request in a short-lived (10 min),
  signed, HttpOnly cookie instead of the HttpSession;
- a success handler that does **not** create a Spring session. It calls `SignInService.googleSucceeded(identity)`,
  which checks the identity and creates or updates the user; the handler then issues a web token pair (D2) as
  cookies and redirects to `returnTo`. A failure handler redirects to `/sign-in?error=<reason>` (`cancelled`,
  `unverified_email`, `domain_not_allowed`).

The issuer is configurable (`AUTH_OIDC_ISSUER_URI`, default `https://accounts.google.com`) so development, tests
and E2E point at a fake server (D11). Google's `sub` claim is the account key; `email_verified` must be true; the
allowed-domains check reads the email domain (lower case). The callback path is the Spring default
`/login/oauth2/code/google`; Vite proxies `/oauth2/**` and `/login/oauth2/**`. The SPA starts sign-in with
`/oauth2/authorization/google?returnTo=<path>`; `returnTo` must be a same-origin path (one leading `/`, no
`//`, no `\`, no scheme) or it is replaced by `/`. Google's own tokens are read once and discarded.

*Alternatives:* hand-written OIDC with a JWT library (more security-sensitive code to own); Google Identity Services
button with a front-end ID token (puts the token in JavaScript and needs a different flow for the CLI anyway).

### D2. Tokens

Both tokens are JWTs signed by the server with HS256 and the key `JWT_SECRET` (at least 32 random bytes; the app
refuses to start without it). Claims:

```
 iss  APP_BASE_URL
 sub  user id
 aud  web | machine           which client the token belongs to
 typ  access | refresh        an access token is never accepted as a refresh token, and back
 jti  random UUID             one per token: the key of the blacklist
 fid  random UUID             family: fixed from the sign-in or login, shared by every rotated token
 mid  machines.id             computer tokens only
 iat, exp
```

| | Access | Refresh |
| --- | --- | --- |
| Lifetime | 15 minutes | 7 days from issue; every refresh issues a new one, so it lives while used; no maximum |
| Web | cookie `oa_access`: HttpOnly, `Secure` outside dev, `SameSite=Lax`, `Path=/api` | cookie `oa_refresh`: same flags, `Path=/api/auth`, `Max-Age` 7 days |
| CLI | `Authorization: Bearer` on the daemon API | body of `/api/auth/token/*` only |

A 30-second clock leeway is allowed on `exp` and `iat`. The JOSE library is the Nimbus one already pulled in by
Spring Security's OAuth2 modules.

*Alternatives:* opaque session ID with a `sessions` table, or one long JWT (both discussed with the user, who chose
this model).

### D3. What is stored where

```
 POSTGRES (schema identity, migration V1)
   users      id, google_subject (unique), email (not unique), display_name, bio, avatar..., + audit columns
   machines   id, user_id, machine_id, hostname, os, cli_version,
              fid (family of the computer's current tokens, unique),
              connected_at, last_seen_at, + audit columns
              unique (user_id, machine_id)
   audit columns (migration V2, every table): created_at, created_by, updated_at, updated_by; "by" = user ID or system

 REDIS (no persistence; every key has a TTL)
   blacklist:<jti>        "logout" | "revoked" | "rotated:<epoch ms>"    TTL = time left on that token
   family:<fid>           revoked family                                 TTL 7 days
   device:<sha256(deviceCode)>   hash: machineId, hostname, os, cliVersion, ip,
                                 state, userId, lastPolledAt, interval   TTL 10 min
   usercode:<sha256(userCode)>   -> sha256(deviceCode)                    TTL 10 min
   ratelimit:<rule>:<key>        counter                                  TTL = window
```

- `email` is not unique: the account is the Google subject, and a reused address must not block or merge accounts.
- `machine_id` is a random UUID the CLI creates once and keeps in its data folder (the daemon already uses it to
  register runtimes). It is a label, not a secret.
- A `family:<fid>` TTL of 7 days is enough: every token of the family expires at most 7 days after the last one was
  issued, which is before the revocation.
- `machines` holds the `fid`, not a `jti`: the refresh token's `jti` changes every 15 minutes, the family does
  not. `last_seen_at` is written at each refresh of the computer (about every 15 minutes), not on every call.

### D4. Checking a request

```
 browser API /api/**          token from cookie oa_access     must be aud=web,      typ=access (+ CSRF on writes)
 daemon API  /api/daemon/**   token from Authorization Bearer must be aud=machine,  typ=access (no cookie, no CSRF)

 1. signature, iss, exp (leeway 30 s)
 2. one Redis round trip: EXISTS blacklist:<jti>, EXISTS family:<fid>
 3. both absent --> caller = (sub, aud, mid); otherwise 401 auth.unauthenticated
    Redis unreachable --> 503 auth.unavailable with Retry-After (fail closed, never 401)
```

Expired access tokens get 401 `auth.token_expired` so clients know to refresh instead of signing out. Every other
401 uses one code, so nobody learns whether a token was ever valid. The daemon endpoints keep their own checks
(the runtime or task belongs to the caller, the caller is still a workspace member). SSE streams are closed by the
server when the access token they were opened with expires; the client refreshes and reconnects.

### D5. Refresh and rotation

```
 web  POST /api/auth/refresh         (cookie oa_refresh, CSRF)          --> new cookies, 204
 CLI  POST /api/auth/token/refresh   {refreshToken}  (no cookie, no CSRF) --> {accessToken, refreshToken, expiries}

 1. signature, typ=refresh, exp; family:<fid> absent
 2. SET blacklist:<jti> "rotated:<now>" NX EX <time left>
      set   --> this request owns the rotation, go on
      exists with "rotated:<t>", now - t <= 10 s --> 409 auth.refresh_superseded (a parallel request won)
      exists otherwise --> replay: SET family:<fid> EX 7 d, 401
 3. the user still exists and its email domain is allowed (Postgres); else 401
 4. aud=machine: a machines row with this fid must exist (Postgres) --> update last_seen_at; else 401
 5. issue a new pair with the same fid (and mid)
```

`SET ... NX` makes the rotation atomic: two requests with the same refresh token cannot both get a new pair. The
10-second allowance covers several tabs or requests refreshing together; the SPA also funnels its own refreshes
through one in-flight promise, and on 409 it simply retries the original request (the winning response has already
replaced the cookies). Step 4 makes Postgres, not Redis, the authority on which computers are connected, so a
disconnected or replaced computer cannot refresh even after Redis lost its keys.

### D6. Revocation

| Event | Effect |
| --- | --- |
| Web sign-out `POST /api/auth/logout` | blacklist the access and refresh `jti` ("logout"), clear both cookies; computers untouched |
| Replayed refresh token (D5) | `family:<fid>` |
| `orchestragent logout` `POST /api/auth/token/revoke {refreshToken}` | `family:<fid>`, delete the `machines` row of that `fid` |
| Disconnect `DELETE /api/me/machines/{id}` (own rows only, 404 otherwise) | `family:<fid>` of the row, delete the row |
| `orchestragent login` again on the same `(user, machine_id)` | `family:<old fid>`, the row gets the new `fid` (D7) |
| `orchestragent login` with `previousRefreshToken` | that token's `jti` and `family:<fid>` too (signature checked, `exp` ignored, same `sub` only) |

### D7. CLI login: OAuth 2.0 Device Authorization Grant (RFC 8628), state in Redis

| Method | Path | Who | Result |
| --- | --- | --- | --- |
| POST | `/api/auth/device` | CLI | `{deviceCode, userCode, verificationUri, verificationUriComplete, expiresIn: 600, interval: 5}`; body `{machineId, hostname, os, cliVersion}` |
| POST | `/api/auth/device/token` | CLI | body `{deviceCode, previousRefreshToken?}`; `{accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, email}` once; else ProblemDetail `device.authorization_pending`, `device.slow_down`, `device.access_denied`, `device.expired` |
| GET | `/api/auth/device/{userCode}` | browser session | computer name, OS, CLI version, IP, code, state |
| POST | `/api/auth/device/{userCode}/approve` | browser session | approved |
| POST | `/api/auth/device/{userCode}/deny` | browser session | denied |

The CLI endpoints (`/api/auth/device`, `/api/auth/device/token`, `/api/auth/token/*`) need no session and no
CSRF and use no cookies; they are part of the daemon API contract in `contracts/` with fixtures. They live under
`/api/auth`, not `/api/daemon`, because the daemon chain requires an access token the CLI does not have yet.

Approve and deny change `state` only from `pending` (Lua script, so a double click or a race cannot approve twice).
The exchange is atomic too: the script reads an `approved` request and deletes both keys in one step, then the
server, in one Postgres transaction, upserts `machines (user_id, machine_id)` with a new `fid` and returns the old
`fid` to blacklist. A missing key means expired or already used (`device.expired`). Polling faster than
`interval` answers `device.slow_down`.

Connection codes use the alphabet `BCDFGHJKLMNPQRSTVWXZ` (20 letters, no vowels, no look-alikes), 8 characters
shown `XXXX-XXXX`; input is upper-cased and stripped of `-` and spaces. Only SHA-256 hashes of both codes reach
Redis.

*Alternative considered:* loopback redirect to `127.0.0.1` (needs a second OAuth client of the "desktop" type,
fails on headless computers, two flows to maintain). Rejected by the user, as was a QR code in the terminal.

### D8. CLI side

- **Storage:** `{accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, email}` per server URL in the OS
  keyring (service `orchestragent`, account = server URL), or in `<data>/credentials.json` with mode 0600 when there
  is no keyring (common on SSH servers and WSL2). Writes are atomic (temporary file + rename). The machine ID is a
  separate, non-secret file in `<data>`. No token in `config.json`, flags or environment variables.
- **login** (`commands/auth/login.rs`): read or create the machine ID; `POST /api/auth/device`; open
  `verificationUriComplete` with `xdg-open` / `open` (skipped when `DISPLAY`/`WAYLAND_DISPLAY` are unset on
  Linux or under SSH); print link and code; poll at `interval` (+5 s on `slow_down`, backoff on network errors)
  until `expiresIn`; send the stored refresh token, if any, as `previousRefreshToken`; store the new pair; print
  "Signed in as".
- **Refresh:** one in-process guard (a mutex) refreshes when the access token expires within 60 s, or once after a
  401 `auth.token_expired`. On 409 `auth.refresh_superseded` it reloads the store and retries. A 401 from the
  refresh endpoint signs out: `start` stops claiming and prints "Signed out: run orchestragent login". A 503 keeps the
  tokens and retries with backoff.
- **logout:** `POST /api/auth/token/revoke`, then delete the stored entry even if the server could not be reached
  (and say so).
- **whoami:** `GET /api/daemon/me` (after a refresh if needed), then print email, name, server URL, computer name
  and `refreshExpiresAt`.
- **sandbox check:** two new escape attempts from inside the sandbox: read `<data>/credentials.json` and query the
  Secret Service over the session D-Bus (Keychain on macOS). Both must fail.

### D9. Rate limits (Redis, fixed windows)

| What | Key | Limit |
| --- | --- | --- |
| `POST /api/auth/device` | IP | 20 per hour |
| Wrong connection codes | account | 10 per hour |
| Polling `/api/auth/device/token` | device request | 1 per `interval` (else `slow_down`) |
| `/api/auth/refresh` and `/api/auth/token/refresh` | IP | 300 per hour |

Google sign-in itself needs no limit of ours. The `test` profile raises the limits; one test context with low
limits checks them (v1 lesson). With Redis down the limiter fails closed like D4 (503).

### D10. Frontend

`shared/api`: on 401 `auth.token_expired`, one shared refresh promise, then the request is retried once; a 401 from
refresh sends the user to `/sign-in?returnTo=<current path>`; 503 `auth.unavailable` shows a retryable error and
keeps the session. The SSE client reconnects after a refresh. `features/auth`: `SignInPage` (one Google button;
messages for the `?error=` values of D1), `DeviceApprovalPage` at `/device` (enter the code when absent, computer
details, warning, Approve / Deny, done, denied and expired states), sign-out in the account menu.
`features/computer`: the connected-computers list on the Computers page (name, OS, connected on, last used,
Disconnect with confirmation) and the guide without tokens. `features/token` is not created. Canvas pages 5 and 6
need these screens before they are built (UI-SPEC section 0).

### D11. Infrastructure and tests

- Redis: a service in `docker-compose.yml` without persistence (`--save "" --appendonly no`), a Testcontainers
  container for `*IT` tests, the same image in E2E; `REDIS_URL`. Spring Data Redis (Lettuce).
- Fake Google: `navikt/mock-oauth2-server` in docker-compose, Testcontainers and E2E with fixed users. Use-case unit
  tests need no server (the identity arrives as a value object). `DEV_LOGIN_CODE` is not reintroduced.
- Unit tests of token logic use an in-memory fake of the revocation port; at least one `*IT` test stops the Redis
  container and checks the 503 path.

## Risks / Trade-offs

- [Redis has no persistence: after a restart, blacklisted `jti` and revoked families are forgotten] → Accepted by
  the user. Web: a signed-out session can refresh again until its refresh token expires (at most 7 days); any access
  token works until it expires (at most 15 minutes). Computers are mostly safe: refresh also needs the `machines` row
  (D5 step 4), so disconnected and replaced computers stay out. Pending device requests are lost: run `login` again.
- [Redis down makes the whole API answer 503] → Chosen by the user (fail closed). Clients keep their tokens and retry.
- [Anyone holding the user's Google session holds their Orchestragent account] → Accepted: Google is the only factor.
- [Device-code phishing: the approval screen is the only defence, and no email tells the victim] → Approval screen
  always shown, with computer name, IP and a plain warning; the computer appears on the Computers page where it can
  be disconnected. Accepted by the user.
- [A malicious approved request can reuse the victim's machine ID and replace that computer's tokens] → Needs the
  victim to approve the attacker's request first; the effect is a sign-out, fixed by `orchestragent login`.
- [`JWT_SECRET` leaks: anyone can mint tokens] → Secret only in the environment, never logged; rotation needs a
  restart and signs everyone out (`kid` allows a smoother rotation later).
- [Refresh tokens live without a maximum while used] → Chosen by the user; replay detection and disconnect are the
  ways to end a stolen one.
- [A Google outage blocks every new sign-in] → Accepted with "Google only". Open sessions and computers keep working.
- [Removing hand-made tokens removes unattended setups (CI, provisioning scripts)] → Out of scope.
- [Google OAuth client in "Testing" status allows only listed test users] → The human creates the Google Cloud
  project and OAuth client; `openid email profile` are non-sensitive scopes. Documented in README.

## Migration Plan

No data or deployed system exists on `rebuild`: `identity/V1` is written in this shape directly, and Redis is added
to the stack in Step 0's docker-compose. Order of work: documents first (PRD, TECHNICAL-DESIGN, UI-SPEC, PLAN,
canvas), then backend tokens and Google sign-in, then the device flow and its contract, then frontend, then CLI, then
E2E. Rollback is reverting the change before merge.
